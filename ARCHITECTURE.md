# DSH Remote Access：架构与威胁模型

## 已确认的 DSH 边界

DSH Web 的 `dsh-host-webserver` 是进程内 HTTP/升级路由注册器；它只有一个 SPA fallback，不能由插件替换成全站认证网关。它能注册额外的 HTTP 与 WebSocket 路径，但不能把现有 fallback/API/WebSocket 路由透明地拦截到另一个监听器。

因此插件采用**独立监听端口**：DSH 原 Web 服务继续仅绑定 `127.0.0.1`；远程网关在用户配置的地址/端口监听，通过认证后将 HTTP、SSE 和 WebSocket 转发到 loopback DSH。插件不改变 DSH 原始监听器，也不安装到当前 DSH profile。

## 组件

```text
四个独立入口，共用同一个端口号 listenPort
  ├─ 本机        → 127.0.0.1:listenPort
  ├─ 局域网      → 每个非 Tailscale IPv4 网卡地址 :listenPort
  ├─ Tailscale   → 100.64.0.0/10 内的地址 :listenPort
  └─ 公网隧道    → frpc（出站）→ frps → HTTPS 域名
        │
        └─ 登录网关 RemoteGateway（每个入口一个 socket，共享同一处理器）
            ├─ 登录、会话、退出 CSRF、限速、Host/Origin 校验
            ├─ 会话按入口隔离；仅公网 HTTPS 入口的 cookie 带 Secure
            ├─ 宿主发布的入口令牌 → 私有上游 DSH Cookie（浏览器不可见）
            ├─ HTTP / SSE / API：认证后逐流代理
            ├─ WebSocket：认证后 upgrade 与双向转发
            └─ TunnelProvider（FRP / 将来的 Cloudflare / 自定义命令）
                  └─ 127.0.0.1:listenPort（网关自身，绝不是 DSH 原始端口）
```

保存设置会让 Loader 重新挂载本插件（cordis 先 `_unload()` 执行销毁、再 `_reload()` 重新 apply），因此网关实例由 `gateway/host.ts` 持有并**跨重挂载复用**：销毁时只挂一个短暂的延时关闭，紧随其后的 apply 取消它并把新配置交给同一个实例做增量调整——只绑定新增地址、只释放被关闭的地址，已有连接与全部会话保持不变。否则每次保存都会拆掉所有监听器并清空会话，表现为"取消一个入口，另一个也掉线"。只有管理员密码变更才会撤销会话。释放某个地址时会先销毁该地址自己的 socket（含已 upgrade 的 WebSocket，`closeAllConnections()` 不覆盖它们），再关闭监听；延时窗口内没有 apply 时（真正卸载或停用）网关才停止。

禁用某个入口只是关闭它对应的 socket：其余入口不受影响，且不需要改动端口号。公网隧道的转发目标是网关本机监听，因此本机入口必须保持启用（配置校验会拒绝关闭它），否则隧道会绕过认证直接暴露上游 DSH。

配置携带 secret **引用**而非值；FRP token 等通过 DSH credentials 服务按操作读取。密码哈希、会话记录与上游认证 Cookie 是本机受限权限运行时数据，不进入普通设置、日志或诊断输出。插件在每次兑换时现场 emit `webserver/entry-url`（以 WebServer 为 subject），从宿主追加的入口记录里取带 `token` 的 URL，用在网关→loopback DSH 的私下链路兑换 Cookie；该令牌每个宿主进程重新签发，因此绝不缓存，只有旧宿主（`0.2.2-rc.2` 之前）才回退到 `Connection.authenticatedUrl()`。代理请求只转发与网关会话关联的上游 Cookie，绝不向浏览器转发 DSH 的 `Set-Cookie` 或启动令牌。保存配置经 configEditor 持久化并等待 Loader 重挂载；故禁用、修改端口、目标与密码策略不要求重启进程。

## 多用户与归属顺序

`v0.3.0` 的鉴权顺序统一为：**登录 → 网关会话绑定 userId → 一次归属判定 → 上游**。登录一次失败即 429/401；网关会话（cookie）自创建时绑定 `userId` 且按 authority 隔离；代理层在转发前按 JSON body/path 提取 `sessionId`（含 ClientConnection 信封的 `payload.args` 与结构化 `address`），执行一次 `isSessionVisible(user, sessionId)`（管理员直接通过、普通用户仅 own-none 则 403、未知会话默认归管理员），列表与工作区响应对普通用户做递归过滤（只含他人会话的容器隐藏），创建响应（单 `sessionId`）自动登记为创建者所有；WebSocket 在 upgrade 时按 URL 查询做同样判定并把归属固化到这个流，帧消息按已固化授权续检。登出、改密、禁用/删除用户撤销该用户跨入口的全部网关会话（含 WS/SSE 长连），删除把会话归属转给管理员。用户元数据（id/username/role/enabled/createdAt）随配置持久化（`CONFIG_VERSION 2`，`v0.3.1` 起为 `3`，新增 `workspaceGrants` 分配表），口令的 scrypt 哈希经各自 credential（`adminPasswordSecretRef` 与 `DSH_REMOTE_USER_<ID>_HASH`）保存，`session_owners` 为网关内存数据（随网关进程与跨重挂载存活，随进程重启清空后未知会话再回落为管理员）；Host RPC 永不回传密码、哈希、token 或 credential 引用明文。

`v0.3.1` 补齐三处日常缺口，鉴权顺序不变：

- **身份与登出**：`/_dsh_remote/session` 除 CSRF token 外返回 `{ id, username, role }`，设置页据此决定渲染哪些区块；子用户只看到「账户 + 退出登录」，管理员看到全部。退出登录复用网关自己的 CSRF 登出接口，直接打开 loopback DSH 端口（非网关入口）时该接口不可用，界面也不显示按钮。
- **管理面在网线上也拒绝**：设置页隐藏只是体验，代理层对子用户凡请求体里出现 `dshRemoteAccess/<method>` 的 Remote 调用一律 403，避免绕过界面直接调管理 RPC。
- **工作区归属与流式过滤**：工作区与会话一样记录创建者（`workspace_owners`，未知回落管理员）；可见规则是「自己创建或仍含有自己会话」。DSH 的侧栏状态来自 Remote mux 的 `workspace/follow` 与 `session/control` 流，网关在 WebSocket 双向桥里记录 `open` 帧的 `streamId → endpoint`，对 Host→浏览器帧逐帧重写：`workspace/follow` 一律以 `replace` 帧下发完整过滤后的 baseline（协议允许，且能隐藏刚失去最后一个可见会话的项目），`session/control` 过滤 baseline 的 projections 键与不可见会话的 projection 帧。`workspace/create` 的响应若 `created: true` 登记创建者为项目归属；按路径复用（`created: false`）保持原主，且只有当该项目已由管理员分配给该用户时才放行，否则把响应改写为 `workspace/not-assigned` 错误信封（提示联系管理员分配），因此共享目录不会产生第二个项目，也不会被未授权用户"顺手"打开。管理员通过「项目分配」写入 `workspaceGrants`（workspaceId → userId → 会话子集，随配置持久化）：项目始终连同会话子集一起分配，会话不能单独分配；被分配用户对项目可见、对勾选的会话可见，其余会话仍被过滤。`workspace/delete` 成功则同时删除归属与分配记录；删除用户时清理其分配；分配或取消分配会主动断开该用户已 upgrade 的 Remote mux socket（`userSockets`），客户端重连后以新授权重建 baseline，避免必须刷新页面。被检查的 JSON 响应先按 `content-encoding` 解压（gzip/deflate/brotli）再解析过滤，未知编码直接 502，绝不把无法过滤的字节转给子用户。

## 安全不变量

3. 四种访问方式独立启停并共用同一端口号。本机/局域网/Tailscale 各绑定自己的地址；公网隧道是出站连接，且必须保留本机监听作为转发目标。
4. 会话按入口隔离：会话记录它是在哪个 authority 上创建的，其他入口的请求即使带着该 cookie 也不被接受。仅公网 HTTPS 入口的 cookie 带 `Secure`。
5. 公网隧道要求 HTTPS 声明和隧道提供商；反向代理场景要求可信代理显式 allowlist，不信任任意 `X-Forwarded-*`。
6. 登录网关位于所有入口之前；认证在代理前发生，HTTP、SSE、API 与 WebSocket 共用同一会话判定。
7. Cookie 使用 `HttpOnly`、`SameSite=Strict`、host-only。网关的退出操作校验 CSRF token；DSH 原生 HTTP 写请求必须同源 Origin/Fetch Metadata/Referer，WebSocket upgrade 检查 Host/Origin 与会话。LAN HTTP 与直连 Tailscale HTTP 不能提供传输加密，不能在不可信网络使用。
8. 管理员密码使用 Node `scrypt` 哈希且至少 10 字符；不明文持久化。
9. 限制请求体、登录次数、会话存活期和最多 1024 个保留会话（容量达到上限时淘汰最早会话）；支持撤销全部会话。
10. 日志脱敏 Authorization、Cookie、token、password、secret 等字段。
11. 自定义隧道命令默认禁用，且不会将 shell 字符串隐式执行。
12. 卸载/禁用清理全部监听器与受管隧道子进程；启用时上游 DSH 目标仅允许 loopback HTTP，避免启动令牌流向外部地址。

## 威胁边界

插件抵御未认证网络访问、常见暴力登录、CSRF、Host-header 路由混淆、未经允许的代理头伪造与日志泄密。它不能保护已被本机恶意软件或同一 OS 用户攻陷的主机；DSH credentials 的本地文件存储也不隔离同一 OS 用户的进程。

公网 TLS 终止于 FRP/Caddy/Nginx 等反向代理时，运营者必须把终止节点地址填入可信代理列表，且隧道到网关的链路必须受控。可信代理必须覆盖或删除客户端自带 `X-Forwarded-*` 头，并发送单一可信值；网关拒绝逗号分隔转发链。Cookie 不按端口隔离，原始 DSH 端口须保持 loopback/防火墙隔离。插件不会自动修改防火墙、DNS、Tailscale ACL 或隧道服务账号。
