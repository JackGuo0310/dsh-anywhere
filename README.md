# DSH Remote Access

用于 DeepSeek Harness Web GUI 的认证远程访问插件：原始 DSH Web 继续只监听 loopback；插件开启独立网关端口，经过登录认证后才反向代理 HTTP、SSE 和 WebSocket。

> 本仓库默认 `enabled: false`，开发过程没有安装或启用到当前 DSH profile。

## 访问能力与统一安全边界

所有 DSH 页面与 API 路径都先经过**登录网关**；未登录的浏览器导航显示中文登录页，API 返回 401，`favicon.ico` 由网关直接响应。网关对 HTTP、SSE、WebSocket upgrade 和 API 统一执行会话认证与 Host 校验；写请求按浏览器 Origin/Fetch Metadata/Referer 判定同源，网关自己的退出操作另用 CSRF token。网关在每次兑换时现场收集 DSH 发布的本进程入口令牌，在本机**私下**交换上游认证 Cookie，不向浏览器转发令牌或上游 Cookie。原始 DSH Web 端口必须保持 loopback/防火墙隔离；插件启用时目标限定为本地 HTTP 监听器；浏览器仍可能直接访问同一主机的不同端口，Cookie 本身不受端口隔离。

四种访问方式**互相独立**，各自启停、保存后即时生效，且**共用同一个端口号**——本机、局域网、Tailscale 是同一端口绑定到不同网卡地址，公网隧道不占本地端口：

- **本机**：监听 `127.0.0.1`。
- **局域网**：监听本机所有非 Tailscale 的 IPv4 网卡地址（列表由设置页的「检测局域网」给出）。
- **Tailscale**：监听 `100.64.0.0/10` 段内的 Tailscale 地址；本插件不管理 Tailscale 登录、ACL 或 DNS。
- **公网隧道（域名 + FRP）**：`frpc` 作为受管子进程启动，把部署者控制的 HTTPS 域名转发到本机的**网关**监听（不是 DSH 原始端口）。FRP 服务端、TLS、DNS 与防火墙由部署者控制。

每种访问方式是一个**独立入口**：会话按入口隔离，从一个入口登录不会自动登录另一个入口；只有公网 HTTPS 入口的 cookie 带 `Secure`。所有入口共用同一套管理员密码与登录限速。

- **扩展点**：`TunnelProvider` 接口允许实现 Cloudflare Tunnel 或其他受控命令适配器。

## 安全设计

- 默认关闭、默认 loopback，外部监听必须已有管理员账户。
- 登录采用版本化 `scrypt` 哈希；密码不写普通配置或日志。
- `HttpOnly`、`SameSite=Strict`、仅当前主机的 session cookie；公网隧道模式使用 `Secure` cookie。普通 LAN HTTP/Tailscale HTTP 会明文传输登录凭据和 Cookie，应仅在受信网络使用，建议通过受管 HTTPS/TLS 终止访问。
- 网关退出接口使用 CSRF token；DSH 原生写请求按同源 Origin/Fetch Metadata/Referer 限制，不要求 DSH 前端注入额外 CSRF header。Host 校验、可信代理 allowlist 和登录限速。
- 登录网关在 HTTP/SSE 流式转发、WebSocket upgrade 和 API 请求前统一认证；客户端断开会终止上游请求。
- 请求体上限、最多 1024 个并发保留会话、会话过期、撤销所有会话、敏感日志字段脱敏。
- 自定义命令隧道默认关闭，并始终以 argv 执行，禁止 shell 插值。

详细模型见 [ARCHITECTURE.md](ARCHITECTURE.md)。

## 管理员密码

首次使用可在设置页直接设置管理员密码；之后修改密码必须输入当前密码。初始密码和新密码均至少 10 个字符，并以 scrypt 哈希保存到 `adminPasswordSecretRef` 指向的 DSH credential。改密成功后会立即撤销全部远程会话；原始密码不会写入配置、状态或日志。

## 界面配置

所有部署配置都可在设置页完成，无需手工编辑 `cordis.patch.yml`：网关开关与共用端口、本机/局域网/Tailscale 三个独立监听、公网隧道开关、DSH 目标、HTTPS 公网地址、可信代理、会话期限、请求体限制、FRP、自定义命令及凭据引用。局域网与 Tailscale 的检测按钮就在各自选项旁。FRP Token 与 STCP 密钥可直接在界面安全写入 DSH credentials，读取时只返回是否已配置，不会把密钥回显到浏览器。保存操作通过 DSH `configEditor` 校验、持久化并应用。

## 版本兼容性

当前 `v0.2.11` 面向 DeepSeek Harness `0.2.1-alpha.4` ~ `0.2.3-alpha.x` 运行时，只声明最低 peer 版本：

- `@deepseek-ai/cordis`：`^4.0.5-alpha.2`
- `@deepseek-ai/dsh-credentials`：`^0.2.1-alpha.4`
- `@deepseek-ai/dsh-typert-protocol`：`^0.2.1-alpha.4`

安装前请确认目标 DSH profile 提供的 peer 版本不低于以上要求；不兼容的大版本不应通过忽略 peer 依赖警告强行安装。

`0.2.2-rc.2` 起 DSH 要求 Web 入口登录，并把入口令牌从 Connection 移到 `webserver/entry-url` 事件：本插件优先在该事件上现场收集令牌，仅在旧宿主上回退到 `Connection.authenticatedUrl()`。

## 安装（Git tag）

`v0.2.11` 尚未发布到 npm。可在目标机器使用 Git tag 安装：

```powershell
# dsh 会将 bundle 安装到指定 profile；按你的实际 profile 名替换 web。
dsh plugin --profile web add https://github.com/JackGuo0310/dsh-anywhere.git#v0.2.11
```

也可先克隆该 tag 并从本地目录安装：

```powershell
git clone --branch v0.2.11 --depth 1 https://github.com/JackGuo0310/dsh-anywhere.git
dsh plugin --profile web add .\dsh-anywhere
```

安装前，目标 DSH 环境需要已经具备上述 peer 依赖。安装操作会修改指定 profile；本开发过程没有安装或启用到当前 DSH profile。

安装后，进入 DSH 设置页的“远程访问网关”：

1. 首次使用先设置至少 10 个字符的管理员密码。
2. 保持 DSH 目标为 `127.0.0.1`，填入实际原始端口（例如 `3080`）。
3. 按需勾选访问方式，它们可以同时启用、共用同一个端口：
   - 本机：访问 `http://127.0.0.1:4173`
   - 局域网：点「检测局域网」确认地址，其他设备访问 `http://<LAN-IP>:4173`
   - Tailscale：点「检测 Tailscale」确认连通，访问 `http://100.x.y.z:4173`
4. 公网隧道：勾选后填写 HTTPS 域名、`frpc` 路径与 frps 地址；密钥直接保存到 DSH credentials。隧道转发到本机监听，因此本机访问方式必须保持启用。
5. 点击“保存并应用”：`configEditor` 持久化配置并等待 Loader 重新挂载插件；各访问方式即时生效，不要求重启 DSH。保存成功后界面重新读取状态。随后访问任一入口，输入管理员密码并进入 DSH。

## FRP 先决条件

- 你自己控制的 `frps` 实例和 DNS 域名；公网使用 HTTPS。
- 在插件 secrets 中保存 FRP token 的**引用**，不要提交 token。
- 将网关保留在 loopback 或仅允许来自受管隧道的地址；不要把原始 DSH port 映射进公网。

## 开发

```powershell
npm ci
npm run check
npm run build
npm test
```

设置页的版本徽标由 `scripts/generate-locale.mjs` 从 `package.json` 生成到 `src/version.generated.ts`；改版本号后必须重新 `npm run build`，徽标才会跟着更新（`src/locale.generated.ts` 同理）。

测试覆盖配置拒绝规则（含旧模式迁移）、密码哈希、会话、限速、日志脱敏、FRP 配置、Tailscale 解析、IPv6 URL、登录页面/图标、私下上游认证交换与撤销竞态、原生 RPC 同源写请求、CSRF 登出、上游重定向包含、HTTP 代理、认证 WebSocket 代理以及保存后网关在新端口重挂载。

## 平台验证

- **Windows**：在 Windows Node 环境执行了 `npm run check`、`npm run build` 与 `npm test`，52/52 测试通过。
- **Linux**：代码只依赖 Node 22 的跨平台模块；`spawn(..., { windowsHide: true })` 在 Linux 被 Node 忽略。尚未在真实 Linux host 上运行集成测试，发布前应执行同一命令并测试 `frpc` 生命周期。
- 用户已在真实 `web` profile 中验证（`v0.1.23` → `v0.2.6`）：本机 `127.0.0.1`、局域网 `192.168.x.x` 与 Tailscale `100.x.y.z` 三个入口可同时访问同一端口，各自独立启停；登录流程、favicon 静默、manifest 静默、保存配置热应用、入口隔离会话实测通过。
- FRP 公网隧道已端到端验证（`v0.2.6`）：Cloudflare → nginx:443 → frps:80 → frpc → 网关 `127.0.0.1:4173` 全链路打通，`https://<子域名>` 显示登录页并可进入 DSH。取消隧道开关后 `frpc` 进程退出、`frps` 返回其默认 404（请求未到达网关），这与开关失效时的网关 421 明显不同；启动、重启、撤销所有会话三个按钮均实测有效。`v0.1.x` 的 `listenHost`/`mode` 配置已自动迁移为新的 `listeners`/`tunnelEnabled`。
- `v0.2.7` 修复启用公网隧道后 LAN/Tailscale 入口登录失败：Origin 校验曾把来源钉死到 `publicBaseUrl`，导致非公网入口的同源写请求被拒。现改为 Origin 只需匹配请求实际到达且已绑定的入口，入口之间仍由 Host 白名单与按 authority 分键的会话隔离。该场景已由集成测试覆盖，并在真实 `web` profile 中复测：Tailscale 与公网隧道两个入口同时可用。
- `v0.2.8` 修掉设置页版本徽标长期停在 `v0.2.6` 的问题：它此前是 `src/client-module.ts` 里手写的常量，bump 版本号不会自动跟随。改为构建时从 `package.json` 生成 `src/version.generated.ts`，与 `src/locale.generated.ts` 一并入库；`npm run check`、`npm run build` 与 52/52 测试通过。
- `v0.2.9` 把 peer 依赖从精确钉死（`~4.0.5-alpha.1` / `0.2.1-alpha.1`）放宽为最低版本声明（`^4.0.5-alpha.2` / `^0.2.1-alpha.4`），使插件不再随每个 alpha 重新发版。配合 DSH `0.2.1-alpha.4` 验证 `npm run build` 与 52/52 测试通过。
- `v0.2.10` 修复「随 DSH 启动隧道」只在插件启动时读取、保存时却不生效的问题：勾选后如果 DSH 已在运行，保存只写入 `cordis.patch.yml`，托管 `frpc` 不会启动，公网随即返回 `frps` 默认 404（服务端没有该域名的代理）。现在保存时若配置要求隧道自启，就在保存过程中直接拉起子进程；同时把隧道纳入与网关相同的宿主单例，配置保存引起的重新挂载改为复用同一个子进程，不再反复杀灭/重生 `frpc`。新增一条覆盖「保存即启动」与「重挂载复用同一 pid」的测试，53/53 通过。
- `v0.2.11` 修复 DSH `0.2.3-alpha.2` 下所有入口返回 502 `DSH upstream authentication failed.`：宿主改为强制 Web 登录后，入口令牌从 `Connection.authenticatedUrl()` 迁到 `webserver/entry-url` 事件，旧调用抛 `TypeError` 并被网关的 catch 统一吞成 502。现在每次兑换时现场 emit 该事件取带 `token` 的入口 URL（不缓存，令牌每个宿主进程都会变），旧宿主才回退到 `Connection.authenticatedUrl()`，也不再强制注入 `connection`。新增一条「入口 URL 由宿主发布、每个会话各自兑换」的测试，54/54 通过。

## 已知限制

- DSH 当前 Webserver 的 SPA fallback 不能由插件截获；安全设计因此使用独立网关端口，而不是劫持原 DSH listener。
- 设置页客户端产物采用 DSH Module Loader，并通过 `dshRemoteAccess` Typert RPC 调用状态、网络发现、Tailscale 检测、会话撤销与隧道操作；已在真实 `web` profile 中验证客户端启动和设置页 RPC。
- 公网 TLS、FRP 服务端、防火墙、DNS、Tailscale ACL 属于部署者责任。目标 DSH 地址不能由不可信用户修改；若网关与原始 DSH 共用 hostname，原始端口必须继续只绑定 loopback/由防火墙隔离。

## 许可证与来源

MIT，见 [LICENSE](LICENSE)。设计来源和许可证边界见 [REFERENCES.md](REFERENCES.md)。
