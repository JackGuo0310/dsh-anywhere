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

每种访问方式是一个**独立入口**：会话按入口隔离，从一个入口登录不会自动登录另一个入口；只有公网 HTTPS 入口的 cookie 带 `Secure`。所有入口共用同一套账号与登录限速。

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

## 账号与会话归属

`v0.3.0` 起网关不再只有「单一管理员密码」，而是**多用户一次登录**：全站只有一个登录页，一次登录即可用页面、API、文件、SSE 与 WebSocket，不会有第二道门。

- **管理员与子用户**：首次使用先在设置页设置唯一的管理员密码（生成 `admin` 账号）。之后管理员可在设置页的「用户」区块建/改密/启用/禁用/删除任意用户（用户名 1–64 字符、密码至少 10 字符、密码只存 scrypt 哈希经 DSH credential 保存，不写普通配置）。普通用户只能用自己的账号登录，不能建用户、不能改他人密码，也看不到管理面。
- **设置页按角色显示**：管理员看到运行状态、访问配置、密码、隧道、用户与会话归属全部区块，底部「账户」区有当前登录身份和「退出登录」；子用户在该设置页只会看到「账户」区（当前身份 + 退出登录），其余配置项不渲染。退出登录走网关自己的 CSRF 登出接口并回到登录页。
- **会话归属（默认创建者所有）**：DSH 里每个会话默认属于创建它的用户。普通用户只见自己的会话；管理员见全部。归属判定在网关代理层按 JSON body/path 提取 `sessionId` 做，普通用户拿着他人 `sessionId` 直接调接口返回 403，不靠前端隐藏；`dshRemoteAccess` 管理 RPC 对子用户一律 403，即使绕过界面直接调也被拒。
- **项目可见性与分配**：项目默认归创建它的用户，管理员可见全部。**项目由管理员分配**：设置页「项目分配」里选一个项目、勾选一个或多个用户即可；会话不能脱离项目单独分配，分配时默认勾选「**分配整个项目**」（该项目现在与以后新建的会话都对她可见）；取消勾选后才按会话挑选，此时默认勾选项目内全部会话，取消勾选即可排除个别会话。被分配的用户能打开该项目并只看到被勾选的会话；未分配的项目用户打不开——若该路径已被别人（例如管理员）登记，DSH 会复用同一个项目而不是新建，网关会拒绝并提示「请联系管理员在项目分配中分配」。分配记录随配置持久化（`CONFIG_VERSION 3`），删除用户时其项目归属与分配记录一并清理；分配/取消分配会立即断开该用户的长连接，客户端重连后立刻看到新列表。
- **撤销与转移**：登出、改密、禁用/删除用户会立即撤销该用户的网关会话（含长连接）；`revokeAllSessions` 保留给管理员一键全踢。管理员可以在「会话归属」区把某个会话转给某用户或转回管理员；删除用户时，其会话与项目归属自动转给管理员，不留孤儿。
- **已建会话**：升级前创建、或网关没见过归属的会话/项目默认归管理员所有（不泄露、普通用户看不到）。同一用户在不同入口都要重新登录一次，但不用改密码；不同入口的登录态继续隔离。
- **局域网明文限制**：普通 LAN HTTP 与 Tailscale HTTP 会明文传输凭据和 Cookie，仅可信网络可用；公网必须走 HTTPS 域名。

## 管理员密码

首次使用可在设置页直接设置管理员密码；之后修改密码必须输入当前密码。初始密码和新密码均至少 10 个字符，并以 scrypt 哈希保存到 `adminPasswordSecretRef` 指向的 DSH credential。改密成功后会撤销该管理员的网关会话；子用户密码同理经各自 `DSH_REMOTE_USER_<ID>_HASH` credential 保存。原始密码不会写入配置、状态或日志，新 RPC 永不返回密码、哈希、token 或 credential 引用明文。

## 界面配置

所有部署配置都可在设置页完成，无需手工编辑 `cordis.patch.yml`：网关开关与共用端口、本机/局域网/Tailscale 三个独立监听、公网隧道开关、DSH 目标、HTTPS 公网地址、可信代理、会话期限、请求体限制、FRP、自定义命令及凭据引用。局域网与 Tailscale 的检测按钮就在各自选项旁。FRP Token 与 STCP 密钥可直接在界面安全写入 DSH credentials，读取时只返回是否已配置，不会把密钥回显到浏览器。保存操作通过 DSH `configEditor` 校验、持久化并应用。

## 版本兼容性

当前 `v0.3.11` 面向 DeepSeek Harness `0.2.1-alpha.4` ~ `0.4.x` 运行时。`engines.dsh` 一条范围声明全部支持版本（存在时它单独决定 DSH 的兼容判定）：

```json
"engines": { "dsh": ">=0.2.1-alpha.4 <0.5" }
```

- `@deepseek-ai/cordis`：`>=4.0.5-alpha.2 <5`
- `@deepseek-ai/dsh-credentials`：`>=0.2.1-alpha.4 <0.5`
- `@deepseek-ai/dsh-typert-protocol`：`>=0.2.1-alpha.4 <0.5`

DSH 的兼容判定用 `includePrerelease: true`，所以这种范围能同时覆盖 alpha、rc 与正式版；按元组写 `^0.3.0-alpha.1` 反而只覆盖 0.3.0 一个元组的预发布，每个新 alpha 元组都得再加一段。下界停在 `0.2.1-alpha.4` 是本插件实际验证过的起点，再往下（0.1.x 等）的插件面不同，不声明支持。

不要在 DSH 提示不兼容时用版本豁免强装：豁免是风险接受，不是修复。确实需要跑未覆盖的版本时，改这里的范围并重新验证。

`v0.3.11` 起适配 DSH `0.4`：Workspace 实体移除 `path`，项目选择器改由 `workspaceRegistry.environments.mainDirectory(workspace.defaultEnvironmentId)` 读取默认环境主目录；网关的 `workspace/follow` 过滤补齐 `environments` 基线以及 `environment` / `environmentRemoved` 增量，保证子用户收到的 `replace` 快照与 DSH 0.4 客户端的 Workspace 模型一致。0.4 之前没有 environments 的旧帧继续兼容。

`0.2.2-rc.2` 起 DSH 要求 Web 入口登录，并把入口令牌从 Connection 移到 `webserver/entry-url` 事件：本插件优先在该事件上现场收集令牌，仅在旧宿主上回退到 `Connection.authenticatedUrl()`。

## 安装（Git tag）

包名现为 `@jackguo0310/dsh-anywhere`（原 `@dsh-community/dsh-remote-access`）。`v0.3.11` 尚未发布到 npm。可在目标机器使用 Git tag 安装：

```powershell
# dsh 会将 bundle 安装到指定 profile；按你的实际 profile 名替换 web。
dsh plugin --profile web add https://github.com/JackGuo0310/dsh-anywhere.git#v0.3.11
```

也可先克隆该 tag 并从本地目录安装：

```powershell
git clone --branch v0.3.11 --depth 1 https://github.com/JackGuo0310/dsh-anywhere.git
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

测试覆盖配置拒绝规则（含旧模式迁移与 v1→v2 用户迁移）、密码哈希、会话、限速、日志脱敏、FRP 配置、Tailscale 解析、IPv6 URL、登录页面/图标、私下上游认证交换与撤销竞态、原生 RPC 同源写请求、CSRF 登出、上游重定向包含、HTTP 代理、认证 WebSocket 代理、保存后网关在新端口重挂载，以及多用户登录、会话归属拦截（HTTP/WS direct 403 + 列表过滤）、会话转移、禁用/删除级联撤销、Host RPC 不泄密。

## 平台验证

- **Windows**：在 Windows Node 环境执行了 `npm run check`、`npm run build` 与 `npm test`，52/52 测试通过。
- **Linux**：代码只依赖 Node 22 的跨平台模块；`spawn(..., { windowsHide: true })` 在 Linux 被 Node 忽略。尚未在真实 Linux host 上运行集成测试，发布前应执行同一命令并测试 `frpc` 生命周期。
- 用户已在真实 `web` profile 中验证（`v0.1.23` → `v0.2.6`）：本机 `127.0.0.1`、局域网 `192.168.x.x` 与 Tailscale `100.x.y.z` 三个入口可同时访问同一端口，各自独立启停；登录流程、favicon 静默、manifest 静默、保存配置热应用、入口隔离会话实测通过。
- FRP 公网隧道已端到端验证（`v0.2.6`）：Cloudflare → nginx:443 → frps:80 → frpc → 网关 `127.0.0.1:4173` 全链路打通，`https://<子域名>` 显示登录页并可进入 DSH。取消隧道开关后 `frpc` 进程退出、`frps` 返回其默认 404（请求未到达网关），这与开关失效时的网关 421 明显不同；启动、重启、撤销所有会话三个按钮均实测有效。`v0.1.x` 的 `listenHost`/`mode` 配置已自动迁移为新的 `listeners`/`tunnelEnabled`。
- `v0.2.7` 修复启用公网隧道后 LAN/Tailscale 入口登录失败：Origin 校验曾把来源钉死到 `publicBaseUrl`，导致非公网入口的同源写请求被拒。现改为 Origin 只需匹配请求实际到达且已绑定的入口，入口之间仍由 Host 白名单与按 authority 分键的会话隔离。该场景已由集成测试覆盖，并在真实 `web` profile 中复测：Tailscale 与公网隧道两个入口同时可用。
- `v0.2.8` 修掉设置页版本徽标长期停在 `v0.2.6` 的问题：它此前是 `src/client-module.ts` 里手写的常量，bump 版本号不会自动跟随。改为构建时从 `package.json` 生成 `src/version.generated.ts`，与 `src/locale.generated.ts` 一并入库；`npm run check`、`npm run build` 与 52/52 测试通过。
- `v0.2.9` 把 peer 依赖从精确钉死（`~4.0.5-alpha.1` / `0.2.1-alpha.1`）放宽为最低版本声明（`^4.0.5-alpha.2` / `^0.2.1-alpha.4`），使插件不再随每个 alpha 重新发版。配合 DSH `0.2.1-alpha.4` 验证 `npm run build` 与 52/52 测试通过。
- `v0.2.10` 修复「随 DSH 启动隧道」只在插件启动时读取、保存时却不生效的问题：勾选后如果 DSH 已在运行，保存只写入 `cordis.patch.yml`，托管 `frpc` 不会启动，公网随即返回 `frps` 默认 404（服务端没有该域名的代理）。现在保存时若配置要求隧道自启，就在保存过程中直接拉起子进程；同时把隧道纳入与网关相同的宿主单例，配置保存引起的重新挂载改为复用同一个子进程，不再反复杀灭/重生 `frpc`。新增一条覆盖「保存即启动」与「重挂载复用同一 pid」的测试，53/53 通过。
- `v0.2.11` 修复 DSH `0.2.2-rc.2` 起 Web 登录强制后所有入口返回 502 `DSH upstream authentication failed.`：入口令牌从 `Connection.authenticatedUrl()` 迁到 `webserver/entry-url` 事件。现在每次兑换时现场 emit 该事件取带 `token` 的入口 URL（不缓存），旧宿主才回退到 `Connection.authenticatedUrl()`；`v0.3.10` 已合入该修复。
- 0.3.1 补上多用户版本的日常使用缺口：设置页新增「账户」区与「退出登录」（走网关 CSRF 登出并回到登录页）；子用户设置页只显示账户区，`dshRemoteAccess` 管理 RPC 在网关层对子用户 403；工作区/项目按「自己创建或含自己会话」可见，并随 Remote mux 的 `workspace/follow` 与 `session/control` 流逐帧过滤，修掉「左侧项目还在、会话却空了」的残留；新建项目自动登记归属，按路径复用的共享项目保持原主并让新增者可见；修复子用户 JSON 响应被 gzip 压缩时网关错误转发损坏字节导致的 `Failed to fetch`（现在先解压 gzip/deflate/brotli 再过滤，未知编码一律 502 拒绝）；项目改为由管理员「项目分配」给用户（会话随项目一起分配、默认全选可取消），未分配的项目用户无法打开并提示联系管理员。`npm run check`、`npm run build` 与 65/65 测试通过。
- 0.3.0 把网关从单一管理员密码升级为多用户：配置版本 `CONFIG_VERSION 1→2`，新增 `users[]`（元数据进配置、每个口令的 scrypt 哈希经各自 credential 保存）；旧单管理员密码在升级时平移为本地 `admin` 用户（幂等、无损，`v0.1.x→listeners/tunnelEnabled` 分支保留）；网关会话绑定 `userId`，代理层按 JSON body/path 提取 `sessionId` 做一次归属判定（管理员全过、未知会话先归管理员），列表/工作区响应按归属过滤，禁用/删用户级联撤销会话、删用户把会话转给管理员；一次登录覆盖页面/API/SSE/WS。面向 `@deepseek-ai/cordis ^4.0.5-alpha.2` / `dsh-credentials ^0.2.1-alpha.4` / `dsh-typert-protocol ^0.2.1-alpha.4`，旧单管理员配置自动迁移为本地 `admin` 用户（老口令仍可登录）。`npm run check`、`npm run build` 与 62/62 测试通过；真实多入口/FRP 验收仍需按上文步骤在 `web` profile 复测。
- `v0.3.2` 修复「项目分配」永远为空：DSH 没有 `workspace/list` 这个 Remote 端点（只有 `workspace/follow` 流），设置页原先调用它，失败后被 catch 吞成空列表，于是只显示「DSH 中暂无项目」。现在改由 Host 的 `listWorkspaces` 直接读 `workspaceRegistry.list()`（同一命名空间，子用户仍被网关 403）。70/70 测试通过。
- `v0.3.3` 修掉子用户侧边栏「所有会话都掉进未分组」：网关把 Host 的 `workspace/follow` 首帧 `baseline` 改写成了 `replace`，而 DSH 客户端的 snapshot 流要求第一帧必须是 `baseline`，否则按协议错误丢弃整条工作区流，于是项目分组全丢。现在首帧保持 `baseline`，后续改动仍发完整的 `replace`。「项目分配」同时改了两处：分配对象只列子用户（管理员本就硬通全部项目），会话列表每页 10 条分页、并显示由 Host `sessionQuery.readTitle` 读取的会话标题（读不到就退回会话 ID）。70/70 测试通过。
- `v0.3.4` 修掉子用户「一直重新连接/连接成功」的抖动：网关在共享的 `/api/remote.mux` 上只要收到一条提到无权会话的消息，就会 `close(1008)` 整条连接，客户端随即重连并原样重发，形成死循环（管理员不做归属校验所以不会触发）。现在只丢弃该消息或对该 stream 回一条 `session/forbidden` 错误帧，连接保持；同时把被拒的用户与 session id 写进 Host 日志（`remote-access:` 前缀，输出在运行 dsh 的终端）。70/70 测试通过。
- `v0.3.5` 支持在同一浏览器里切换账号：登录页成功后会先清掉该入口 origin 的 localStorage、sessionStorage、IndexedDB、Cache Storage 和 Service Worker，再进入应用；同时给登录/登出响应加 `Clear-Site-Data: "storage", "cache"`（该头只在安全上下文生效，所以 HTTP 局域网入口靠页面脚本完成同样的清理）。这样 admin 与子用户之间来回切换不会再残留上一个身份的工作区/会话引用，也就不会出现只对旧浏览器 profile 复现的重连抖动。70/70 测试通过。
- `v0.3.6` 修掉子用户「用一会儿就重新连接」的另一个成因：DSH 在一轮对话里创建的子代理/分叉会话没有「所属用户」，网关按旧规则判定为管理员所有，子用户自己的子代理记录因此被判无权、界面反复请求并被拒。现在网关从会话列表与 mux 帧里记录 `parentSessionId`，可见性沿血缘往上找（最多 8 层），子用户能看到自己会话派生的子会话；工作区可见性同规则。另外给 `/api/remote.mux` 增加了关闭原因日志（两侧 close code）与升级拒绝日志，都带 `remote-access:` 前缀输出到运行 dsh 的终端。70/70 测试通过。
- `v0.3.7` 项目分配支持「分配整个项目」（默认勾选）：勾上就是项目级授权，项目当前与以后新建的会话都对该用户可见；取消勾选回退到会话级挑选（默认全选，可取消个别）。配置新增 `workspaceGrants[].wholeProject`（旧配置缺省 false，自动兼容）；网关从 `workspace/follow` 帧与 JSON 响应里记录会话所属项目，用于整项目授权判定，且在该帧被过滤前先登记，新建会话在下一帧即生效。70/70 测试通过。
- `v0.3.8` 已分配列表改为显示「已共享 {shared}/{total} 个会话」：shared 只算项目里仍存在的会话，total 是项目当前会话数；整项目授权显示「整个项目（当前 {count} 个会话）」。70/70 测试通过。
- `v0.3.9` 兼容 DeepSeek Harness `0.3.0-alpha.1`：原先只声明 peer 依赖范围，DSH 按 peer 版本判定并直接跳过整个 bundle。现改为声明 `engines.dsh: ^0.2.1-alpha.4 || ^0.3.0-alpha.1`，peer 范围同步放宽到 cordis `^4.2.0-alpha.4`、credentials/typert-protocol `^0.3.0-alpha.1`。已用 0.3.0-alpha.1 的包重新 `npm run build` 与 `npm test`（70/70 通过），并逐个核对所用 DSH 面仍在：`TypertRemoteService`/`Remote`、`webserver/entry-url`、`workspaceRegistry.list`、`sessionQuery.readTitle`、`settings.section`、client `inject` 写法。注意：安装目录自带的升级指南只到 `v0.2.3-alpha.4`，`0.3.0-alpha.1` 的变更没有对应指南，运行时行为仍需在宿主实际验证。
- `v0.3.10` 把 DSH 兼容声明收成单段范围 `engines.dsh: >=0.2.1-alpha.4 <0.4`（peer 同步为 cordis `>=4.0.5-alpha.2 <5`、dsh-credentials/dsh-typert-protocol `>=0.2.1-alpha.4 <0.4`）。DSH 的判定用 `semver.satisfies(..., { includePrerelease: true })`，因此这一条范围同时覆盖 0.2.1-alpha.4 起到 0.3.x 的所有 alpha/rc/正式版，不必每个新 alpha 元组再补一段（`^0.3.0-alpha.1` 这类写法只覆盖 0.3.0 一个元组的预发布）。下界保持已验证的起点，不降到 0.1.x。70/70 测试通过。
- `v0.3.11` 适配 DeepSeek Harness `0.4.0-alpha.1`，并把包名改为 `@jackguo0310/dsh-anywhere`（插件行 id 仍为 `dsh-remote-access`，仓库仍为 `JackGuo0310/dsh-anywhere`）。`engines.dsh` 放宽为 `>=0.2.1-alpha.4 <0.5`，credentials/typert-protocol peer 同步为 `<0.5`，cordis peer 保持 `>=4.0.5-alpha.2 <5`；开发依赖对齐 0.4 运行时（cordis `4.2.2-alpha.3`、credentials/typert-protocol `0.4.0-alpha.1`）。两处 0.4 真实接口变化：Workspace 实体不再有 `path`，项目选择器改读 `workspaceRegistry.environments.mainDirectory(defaultEnvironmentId)` 并保留旧宿主 `path` 回退；子用户 `workspace/follow` 过滤在 `replace` 快照中补齐与可见项目一一对应的 `environments`，并处理 `environment` / `environmentRemoved` 增量，避免丢弃环境或让项目短暂引用已移除环境。新增 0.4 workspace 目录测试与 4 条工作区流测试，`npm run check`、`npm run build`、75/75 测试通过。

## 已知限制

- DSH 当前 Webserver 的 SPA fallback 不能由插件截获；安全设计因此使用独立网关端口，而不是劫持原 DSH listener。
- 设置页客户端产物采用 DSH Module Loader，并通过 `dshRemoteAccess` Typert RPC 调用状态、网络发现、Tailscale 检测、会话撤销与隧道操作；已在真实 `web` profile 中验证客户端启动和设置页 RPC。
- 公网 TLS、FRP 服务端、防火墙、DNS、Tailscale ACL 属于部署者责任。目标 DSH 地址不能由不可信用户修改；若网关与原始 DSH 共用 hostname，原始端口必须继续只绑定 loopback/由防火墙隔离。

## 许可证与来源

MIT，见 [LICENSE](LICENSE)。设计来源和许可证边界见 [REFERENCES.md](REFERENCES.md)。
