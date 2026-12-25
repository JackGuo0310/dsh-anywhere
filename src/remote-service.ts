
import { assertSafeConfig, resolveBindAddresses, type RemoteAccessConfig, type UserConfig, type WorkspaceGrantConfig } from './config.js'
import { FrpTunnelProvider } from './tunnel/frp.js'
import { CustomCommandTunnelProvider } from './tunnel/custom-command.js'
import { adoptTunnel, hostedTunnel, releaseTunnel, shutdownTunnel, tunnelKey } from './tunnel/host.js'
import type { TunnelProvider } from './tunnel/types.js'
import { reconcileGateway, releaseGateway, shutdownGateway } from './gateway/host.js'
import type { RemoteGateway } from './gateway/remote-gateway.js'
import { detectTailscale } from './network/tailscale.js'
import { hashPassword } from './security/password.js'
import { ADMIN_USER_ID, secretRefForUser, toUserMeta, type UserRecord } from './security/users.js'
import type { Context } from '@deepseek-ai/cordis'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'

/**
 * DSH dropped `Connection.authenticatedUrl` when Web authentication became mandatory: the
 * launch token is now published on request through the `webserver/entry-url` event, which no
 * installed peer package types. The host is therefore read structurally, exactly like the
 * other optional services in this file.
 */
type WebEntry = { url: string }
type EntryUrlHost = {
  get(name: string): unknown
  emit(thisArg: unknown, event: string, baseUrl: string, entries: WebEntry[]): void
}

/** Hosts before that change still mint the same URL from their Connection service. */
type ConnectionAuth = { authenticatedUrl?(baseUrl: string): string }

/**
 * The DSH project registry, read structurally so an older or newer Host still answers.
 * DSH 0.4 removed `Workspace.path`: a workspace now owns an environment, and the
 * default environment's main directory is the display path. Older hosts still answer `path`.
 */
type WorkspaceRegistryEntry = { id?: string, workspaceId?: string, title?: string, path?: string, defaultEnvironmentId?: string, sessionIds?: string[] }
type WorkspaceEnvironments = { mainDirectory?(id: string): string }
type WorkspaceRegistry = { list(): WorkspaceRegistryEntry[], environments?: WorkspaceEnvironments }

/** Session titles live in the Host's own query service; DSH exposes no Remote endpoint for them. */
type SessionTitleQuery = { readTitle(sessionId: string): Promise<{ title?: string } | undefined> }

/**
 * Collect this host's current Web entry URL. The launch token is minted per process, so the
 * URL is published and read on every exchange and never cached. The origin, path and token
 * shape stay validated by `upstream-auth` before the token leaves the loopback link.
 */
function publishedEntryUrl(ctx: Context, baseUrl: string): string {
  const host = ctx as unknown as Partial<EntryUrlHost>
  const webServer = typeof host.get === 'function' ? host.get('webServer') : undefined
  if (webServer === undefined || typeof host.emit !== 'function') throw new Error('remote-access: the DSH web server is unavailable')
  const entries: WebEntry[] = []
  host.emit(webServer, 'webserver/entry-url', baseUrl, entries)
  const entry = entries.find((candidate) => /[?&]token=/.test(candidate?.url ?? ''))
  if (!entry) throw new Error('remote-access: no token entry published upstream')
  return entry.url
}

type Credentials = {
  resolve(ref: string): Promise<{ value: string } | undefined>
  describe(ref: string): Promise<{ configured: boolean, source?: string, writable: boolean }>
  set(ref: string, value: string): Promise<void>
}

type PasswordChangeRequest = { currentPassword?: unknown, newPassword?: unknown }
type FullConfigRequest = { config?: unknown, secrets?: unknown }
type ConfigEditorEntry = { options?: { id?: string, name?: string } }
type ConfigEditor = {
  entries(): ConfigEditorEntry[]
  edit(entry: ConfigEditorEntry, change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>): Promise<void>
}

function redactConfig(config: RemoteAccessConfig) {
  return {
    ...config,
    frp: config.frp ? { ...config.frp } : undefined,
    tunnel: config.frp ? 'frp' : config.customCommandEnabled ? 'custom-command' : undefined,
  }
}

function objectOf(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Configuration must be an object.')
  return value as Record<string, unknown>
}

function optionalSecret(value: unknown): string | undefined {
  return typeof value === 'string' && value.length ? value : undefined
}

function stringOf(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value) throw new Error(`${field} is required.`)
  return value
}

/** Whether a saved configuration asks for the tunnel to run by itself. */
function startsWithDsh(config: RemoteAccessConfig): boolean {
  return config.frp?.startWithDsh === true || config.customCommandEnabled === true
}


/** Host RPC surface. It never returns passwords, password hashes, tokens, or credential references. */
export class RemoteAccessService extends TypertRemoteService {
  private gateway: RemoteGateway | undefined
  private tunnel: TunnelProvider | undefined

  constructor(ctx: Context, private readonly config: RemoteAccessConfig) {
    super(ctx, 'dshRemoteAccess', { namespace: 'dshRemoteAccess' })
  }

  async start(): Promise<void> {
    const usersWithHashes = await this.loadUsers()
    const passwordHash = usersWithHashes.find((user) => user.role === 'admin')?.passwordHash
    // The base URL must stay this gateway's loopback target: the exchange checks the origin.
    const authenticatedUrl = () => {
      const baseUrl = `${this.config.target.protocol}://${this.config.target.host}:${this.config.target.port}/`
      try {
        return publishedEntryUrl(this.ctx, baseUrl)
      } catch (error) {
        // Older hosts publish no entry URL and still hand the token out through Connection.
        const connection = this.ctx.get('connection') as ConnectionAuth | undefined
        if (connection && typeof connection.authenticatedUrl === 'function') return connection.authenticatedUrl(baseUrl)
        throw error
      }
    }
    // The gateway outlives a configuration remount; only the addresses that changed rebind.
    this.gateway = await reconcileGateway(this.config, passwordHash, authenticatedUrl, usersWithHashes.length > 0 ? usersWithHashes : undefined, this.config.workspaceGrants, (message) => this.ctx.logger?.warn?.(message))
    try {
      this.tunnel = await adoptTunnel(tunnelKey(this.config), () => this.createTunnel())
      if (this.tunnel && startsWithDsh(this.config)) await this.tunnel.start()
    } catch (error) {
      try { await this.stop() } catch { /* Preserve the startup failure. */ }
      throw error
    }
  }

  /** The plugin was disposed: stop managed children now, but let a remount re-adopt them. */
  release(): void {
    this.tunnel = undefined
    this.gateway = undefined
    releaseTunnel()
    releaseGateway()
  }

  async stop(): Promise<void> {
    this.tunnel = undefined
    this.gateway = undefined
    try { await shutdownTunnel() } finally { await shutdownGateway() }
  }

  @Remote('status')
  async status(): Promise<unknown> {
    const usersWithHashes = this.gateway ? this.gateway.listUsers().map((meta) => ({ ...meta, passwordHash: this.gateway!.userById(meta.id)?.passwordHash })) : await this.loadUsers()
    const administratorConfigured = usersWithHashes.some((user) => !!user.passwordHash)
    // A remount hands the running child to the next instance, so read the host when this one
    // was already disposed.
    const tunnel = this.tunnel ?? hostedTunnel()
    return {
      configured: redactConfig(this.config),
      running: !!this.gateway,
      bound: this.gateway?.boundAuthorities() ?? [],
      addresses: this.gateway?.listenAddresses() ?? [],
      administratorConfigured,
      users: usersWithHashes.map((user) => toUserMeta(user)),
      tunnel: tunnel ? { id: tunnel.id, ...tunnel.status() } : undefined,
    }
  }

  @Remote('saveCommonConfig')
  async saveConfig(request: FullConfigRequest): Promise<unknown> {
    const submitted = objectOf(request?.config)
    const secrets = objectOf(request?.secrets ?? {})
    const administratorConfigured = (await this.loadUsers()).some((user) => !!user.passwordHash)
    const submittedUsers = Array.isArray((submitted as { users?: unknown }).users) ? (submitted as { users: UserConfig[] }).users : this.config.users
    const submittedGrants = Array.isArray((submitted as { workspaceGrants?: unknown }).workspaceGrants) ? (submitted as { workspaceGrants: WorkspaceGrantConfig[] }).workspaceGrants : this.config.workspaceGrants
    const next = assertSafeConfig({ ...submitted, version: this.config.version, adminConfigured: administratorConfigured, users: submittedUsers, workspaceGrants: submittedGrants })
    const secretWrites: Array<[string | undefined, string | undefined]> = [
      [next.frp?.tokenSecretRef, optionalSecret(secrets.frpToken)],
      [next.frp?.stcpSecretRef, optionalSecret(secrets.stcpSecret)],
    ]
    for (const [ref, value] of secretWrites) if (ref && value) await this.credentials().set(ref, value)
    // Resolve before the edit: reconciling the entry disposes this instance.
    const token = next.frp?.authMethod === 'token' ? await this.resolveCredential(next.frp.tokenSecretRef) : undefined
    const stcpSecret = next.frp?.transport === 'stcp' ? await this.resolveCredential(next.frp.stcpSecretRef) : undefined
    const editor = this.ctx.get('configEditor') as ConfigEditor | undefined
    if (!editor) throw new Error('DSH configuration editor is unavailable.')
    const entry = editor.entries().find((item) => item.options?.id === 'dsh-remote-access' || item.options?.name === '@jackguo0310/dsh-anywhere')
    if (!entry) throw new Error('Remote access configuration entry was not found.')
    await editor.edit(entry, () => ({ ...next }))
    await this.startSavedTunnel(next, token, stcpSecret)
    return { saved: true, secretsUpdated: secretWrites.filter(([ref, value]) => ref && value).length }
  }

  /** Persisted user rows for the users that currently exist (created ones included). */
  private async currentUserConfigs(): Promise<UserConfig[]> {
    const metas = this.gateway ? this.gateway.listUsers() : (await this.loadUsers()).map((user) => toUserMeta(user))
    return metas.map((meta) => {
      const persisted = this.config.users.find((item) => item.id === meta.id)
      return persisted
        ? { ...persisted, username: meta.username, role: meta.role, enabled: meta.enabled }
        : { id: meta.id, username: meta.username, role: meta.role, enabled: meta.enabled, createdAt: meta.createdAt, passwordSecretRef: secretRefForUser(meta.id) }
    })
  }

  private async persistUsers(users: UserConfig[], grants: WorkspaceGrantConfig[] = this.config.workspaceGrants): Promise<void> {
    const next = assertSafeConfig({ ...this.config, users, workspaceGrants: grants, version: this.config.version, adminConfigured: (await this.loadUsers()).some((user) => !!user.passwordHash) || users.length > 0 })
    const editor = this.ctx.get('configEditor') as ConfigEditor | undefined
    if (!editor) return
    const entry = editor.entries().find((item) => item.options?.id === 'dsh-remote-access' || item.options?.name === '@jackguo0310/dsh-anywhere')
    if (!entry) return
    await editor.edit(entry, () => ({ ...next }))
  }

  /**
   * Ticking "start with DSH" has to take effect on the save that ticks it, not at the next DSH
   * restart. The remount may also have left no child behind, so the tunnel is adopted here and
   * the settings page reads the real state from status().
   */
  private async startSavedTunnel(config: RemoteAccessConfig, token?: string, stcpSecret?: string): Promise<void> {
    try {
      const tunnel = await adoptTunnel(tunnelKey(config), () => this.createTunnel(config, token, stcpSecret))
      if (tunnel) this.tunnel = tunnel
      if (tunnel && startsWithDsh(config)) await tunnel.start()
    } catch (error) {
      this.ctx.logger?.warn?.(error instanceof Error ? error : new Error(String(error)))
    }
  }

  @Remote('secretStatus')
  async secretStatus(): Promise<unknown> {
    const credentials = this.credentials()
    const refs: Record<string, string | undefined> = {
      administrator: this.config.adminPasswordSecretRef,
      frpToken: this.config.frp?.tokenSecretRef,
      stcpSecret: this.config.frp?.stcpSecretRef,
    }
    for (const user of this.config.users ?? []) refs[`user:${user.id}`] = user.passwordSecretRef
    const result: Record<string, unknown> = {}
    for (const [key, ref] of Object.entries(refs)) result[key] = ref ? await credentials.describe(ref) : { configured: false, writable: true }
    return result
  }

  /**
   * List the Host's registered projects for the assignment picker. DSH publishes no
   * `workspace/list` Remote endpoint — only the `workspace/follow` stream — so the Host
   * reads its own registry instead of reconstructing the baseline from a stream.
   */
  @Remote('listWorkspaces')
  async listWorkspaces(): Promise<unknown> {
    const registry = this.ctx.get('workspaceRegistry') as WorkspaceRegistry | undefined
    if (!registry || typeof registry.list !== 'function') return { workspaces: [] }
    const environments = registry.environments
    const pathOf = (workspace: WorkspaceRegistryEntry): string => {
      const environmentId = workspace.defaultEnvironmentId
      if (typeof environmentId === 'string' && environmentId) {
        try {
          const directory = environments?.mainDirectory?.(environmentId)
          if (typeof directory === 'string' && directory.length > 0) return directory
        } catch { /* An older host has no environments; a stale id falls back to its own path. */ }
      }
      return typeof workspace.path === 'string' ? workspace.path : ''
    }
    const workspaces = registry.list().flatMap((workspace) => {
      const workspaceId = typeof workspace.id === 'string' ? workspace.id : workspace.workspaceId
      if (!workspaceId) return []
      const path = pathOf(workspace)
      const title = typeof workspace.title === 'string' && workspace.title.length > 0 ? workspace.title : path || workspaceId
      return [{ workspaceId, title, path, sessionIds: [...(workspace.sessionIds ?? [])] }]
    })
    return { workspaces }
  }

  /**
   * Titles for the sessions the assignment picker is about to show. Reading one
   * page at a time keeps the log fold off the settings page's first render.
   */
  @Remote('sessionTitles')
  async sessionTitles(request: { sessionIds?: unknown }): Promise<unknown> {
    const requested = Array.isArray(request?.sessionIds)
      ? request!.sessionIds.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, 50)
      : []
    const titles: Record<string, string> = {}
    const query = this.ctx.get('sessionQuery') as SessionTitleQuery | undefined
    if (requested.length > 0 && query && typeof query.readTitle === 'function') {
      await Promise.all(requested.map(async (sessionId) => {
        try {
          const snapshot = await query.readTitle(sessionId)
          if (snapshot && typeof snapshot.title === 'string' && snapshot.title.length > 0) titles[sessionId] = snapshot.title
        } catch { /* a missing title keeps the session id as its label. */ }
      }))
    }
    return { titles }
  }

  @Remote('listWorkspaceGrants')
  async listWorkspaceGrants(): Promise<unknown> {
    const grants = this.gateway?.listWorkspaceGrants() ?? this.config.workspaceGrants.map((grant) => ({ ...grant }))
    const users = this.gateway ? this.gateway.listUsers() : (await this.loadUsers()).map((user) => toUserMeta(user))
    return { grants, users }
  }

  /**
   * Share one project with one or more users. Either the whole project is shared —
   * every session in it, including ones created later — or a session subset the
   * caller picked; a bare session is never assigned on its own.
   */
  @Remote('assignWorkspace')
  async assignWorkspace(request: { workspaceId?: unknown, userIds?: unknown, sessionIds?: unknown, wholeProject?: unknown }): Promise<unknown> {
    const workspaceId = stringOf(request?.workspaceId, 'workspaceId')
    const userIds = Array.isArray(request?.userIds) ? request!.userIds.filter((id): id is string => typeof id === 'string' && id.length > 0) : []
    const wholeProject = request?.wholeProject === true
    const sessionIds = wholeProject ? [] : Array.isArray(request?.sessionIds) ? request!.sessionIds.filter((id): id is string => typeof id === 'string' && id.length > 0) : []
    if (userIds.length === 0) throw new Error('Select at least one user.')
    if (this.gateway) this.gateway.assignWorkspace(workspaceId, userIds, sessionIds, wholeProject)
    const grants = mergeGrants(this.config.workspaceGrants, workspaceId, userIds, sessionIds, wholeProject)
    await this.persistUsers(await this.currentUserConfigs(), grants)
    return { assigned: true, workspaceId, userIds, sessionIds, wholeProject }
  }

  @Remote('revokeWorkspace')
  async revokeWorkspace(request: { workspaceId?: unknown, userId?: unknown }): Promise<unknown> {
    const workspaceId = stringOf(request?.workspaceId, 'workspaceId')
    const userId = typeof request?.userId === 'string' && request.userId ? request.userId : undefined
    if (this.gateway) this.gateway.revokeWorkspace(workspaceId, userId)
    const grants = this.config.workspaceGrants.filter((grant) => grant.workspaceId !== workspaceId || (userId !== undefined && grant.userId !== userId))
    await this.persistUsers(await this.currentUserConfigs(), grants)
    return { revoked: true }
  }
  @Remote('discoverNetwork')
  async discoverNetwork(): Promise<unknown> {
    // Report exactly what the LAN listener would bind, so the UI cannot drift from the gateway.
    const lanIpv4 = resolveBindAddresses({ ...this.config, listeners: { local: false, lan: true, tailscale: false } })
      .filter((address) => address !== '127.0.0.1')
    return { lanIpv4, gatewayPort: this.config.listenPort }
  }

  @Remote('detectTailscale')
  async detectTailscale(): Promise<unknown> {
    return detectTailscale()
  }

  @Remote('startTunnel')
  async startTunnel(): Promise<unknown> {
    if (!this.tunnel) throw new Error('No tunnel provider is configured.')
    return { id: this.tunnel.id, ...(await this.tunnel.start()) }
  }

  @Remote('restartTunnel')
  async restartTunnel(): Promise<unknown> {
    if (!this.tunnel) throw new Error('No tunnel provider is configured.')
    return { id: this.tunnel.id, ...(await this.tunnel.restart()) }
  }

  @Remote('changePassword')
  async changePassword(request: PasswordChangeRequest): Promise<unknown> {
    if (!this.config.adminPasswordSecretRef) throw new Error('Administrator password credential reference is not configured.')
    if (!request || typeof request.newPassword !== 'string') throw new Error('A new administrator password is required.')
    const usersWithHashes = await this.loadUsers()
    const storedHash = usersWithHashes.find((user) => user.role === 'admin')?.passwordHash
    const runtimeHash = this.gateway?.passwordRecord()
    const initializing = !storedHash && !runtimeHash
    if (!initializing && !this.gateway) throw new Error('Gateway is not running. Start it before changing the administrator password.')
    if (!initializing && typeof request.currentPassword !== 'string') throw new Error('The current administrator password is required.')

    if (initializing) {
      const nextHash = await hashPassword(request.newPassword)
      await this.credentials().set(this.config.adminPasswordSecretRef, nextHash)
      if (this.gateway) {
        try { this.gateway.revokeUserSessions(ADMIN_USER_ID) } catch { /* no sessions yet */ }
      }
      await this.persistUsers([
        ...this.config.users.filter((user) => user.id !== ADMIN_USER_ID),
        { id: ADMIN_USER_ID, username: 'admin', role: 'admin', enabled: true, createdAt: new Date().toISOString(), passwordSecretRef: this.config.adminPasswordSecretRef },
      ])
      return { changed: true, initialized: true, sessionsRevoked: false }
    }

    const nextHash = await this.gateway!.changeAdminPassword(request.currentPassword as string, request.newPassword)
    try {
      await this.credentials().set(this.config.adminPasswordSecretRef, nextHash)
    } catch (error) {
      // Do not leave a runtime-only password after credential persistence fails.
      await this.stop()
      throw error
    }
    await this.persistUsers([
      ...this.config.users.map((user) => user.id === ADMIN_USER_ID ? { ...user, passwordSecretRef: user.passwordSecretRef ?? this.config.adminPasswordSecretRef } : user),
    ])
    return { changed: true, initialized: false, sessionsRevoked: true }
  }

  @Remote('revokeAllSessions')
  async revokeAllSessions(): Promise<unknown> {
    if (!this.gateway) throw new Error('Gateway is not running.')
    this.gateway.revokeAllSessions()
    return { revoked: true }
  }

  @Remote('listUsers')
  async listUsers(): Promise<unknown> {
    if (this.gateway) return { users: this.gateway.listUsers() }
    return { users: (await this.loadUsers()).map((user) => toUserMeta(user)) }
  }

  @Remote('createUser')
  async createUser(request: { username?: unknown, password?: unknown, role?: unknown }): Promise<unknown> {
    const username = stringOf(request?.username, 'username')
    const password = stringOf(request?.password, 'password')
    const role = request?.role === 'admin' ? 'admin' as const : 'user' as const
    if (this.gateway) {
      const meta = await this.gateway.createUser({ username, password, role })
      const secretRef = secretRefForUser(meta.id)
      const hash = this.gateway.userById(meta.id)?.passwordHash
      if (hash) await this.credentials().set(secretRef, hash)
      const userConfigs = await this.userConfigsAfter(`${meta.id}:${meta.username}`)
      await this.persistUsers(userConfigs)
      return { user: meta }
    }
    const hash = await hashPassword(password)
    const id = username.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'user'
    const secretRef = secretRefForUser(id)
    await this.credentials().set(secretRef, hash)
    const configs = await this.userConfigsAfter(`${id}:${username}`)
    await this.persistUsers(configs)
    return { user: { id, username, role, enabled: true, createdAt: new Date().toISOString() } }
  }

  private async userConfigsAfter(key: string): Promise<UserConfig[]> {
    const existing = this.gateway ? this.gateway.listUsers() : (await this.loadUsers()).map((user) => toUserMeta(user))
    const next: UserConfig[] = existing.map((meta) => {
      const persisted = this.config.users.find((item) => item.id === meta.id)
      if (persisted) return persisted
      if (`${meta.id}:${meta.username}` === key) {
        return { id: meta.id, username: meta.username, role: meta.role, enabled: meta.enabled, createdAt: meta.createdAt, passwordSecretRef: secretRefForUser(meta.id) }
      }
      return { id: meta.id, username: meta.username, role: meta.role, enabled: meta.enabled, createdAt: meta.createdAt, passwordSecretRef: secretRefForUser(meta.id) }
    })
    for (const persisted of this.config.users) if (!next.some((item) => item.id === persisted.id)) next.push(persisted)
    return next
  }

  @Remote('setUserPassword')
  async setUserPassword(request: { userId?: unknown, newPassword?: unknown }): Promise<unknown> {
    const userId = stringOf(request?.userId, 'userId')
    const newPassword = stringOf(request?.newPassword, 'newPassword')
    if (this.gateway) {
      const hash = await this.gateway.changeUserPasswordByAdmin(userId, newPassword)
      const secretRef = this.config.users.find((item) => item.id === userId)?.passwordSecretRef ?? secretRefForUser(userId)
      await this.credentials().set(secretRef, hash)
      return { changed: true, sessionsRevoked: true }
    }
    const hash = await hashPassword(newPassword)
    const secretRef = this.config.users.find((item) => item.id === userId)?.passwordSecretRef ?? secretRefForUser(userId)
    await this.credentials().set(secretRef, hash)
    return { changed: true, sessionsRevoked: true }
  }

  @Remote('setUserEnabled')
  async setUserEnabled(request: { userId?: unknown, enabled?: unknown }): Promise<unknown> {
    const userId = stringOf(request?.userId, 'userId')
    const enabled = request?.enabled === true
    if (this.gateway) {
      const meta = this.gateway.setUserEnabled(userId, enabled)
      const users = this.config.users.map((item) => item.id === userId ? { ...item, enabled } : item)
      await this.persistUsers(users)
      return { user: meta }
    }
    const users = this.config.users.map((item) => item.id === userId ? { ...item, enabled } : item)
    if (!users.some((item) => item.id === userId)) throw new Error('User not found.')
    if (userId === ADMIN_USER_ID && !enabled && users.filter((item) => item.role === 'admin' && item.enabled).length === 0) throw new Error('At least one enabled administrator is required.')
    await this.persistUsers(users)
    const updated = users.find((item) => item.id === userId)!
    return { user: { id: updated.id, username: updated.username, role: updated.role, enabled: updated.enabled, createdAt: updated.createdAt } }
  }

  @Remote('deleteUser')
  async deleteUser(request: { userId?: unknown }): Promise<unknown> {
    const userId = stringOf(request?.userId, 'userId')
    if (this.gateway) {
      const meta = this.gateway.deleteUser(userId)
      await this.persistUsers(this.config.users.filter((item) => item.id !== userId))
      return { deleted: meta }
    }
    const target = this.config.users.find((item) => item.id === userId)
    if (!target) throw new Error('User not found.')
    if (target.role === 'admin' && this.config.users.filter((item) => item.role === 'admin').length <= 1) throw new Error('At least one administrator user is required.')
    await this.persistUsers(this.config.users.filter((item) => item.id !== userId))
    return { deleted: { id: target.id, username: target.username, role: target.role, enabled: target.enabled, createdAt: target.createdAt } }
  }

  @Remote('renameUser')
  async renameUser(request: { userId?: unknown, username?: unknown }): Promise<unknown> {
    const userId = stringOf(request?.userId, 'userId')
    const username = stringOf(request?.username, 'username')
    if (this.gateway) {
      const meta = await this.gateway.renameUser(userId, username)
      const users = this.config.users.map((item) => item.id === userId ? { ...item, username } : item)
      await this.persistUsers(users)
      return { user: meta }
    }
    const users = this.config.users.map((item) => item.id === userId ? { ...item, username } : item)
    await this.persistUsers(users)
    const updated = users.find((item) => item.id === userId)!
    return { user: { id: updated.id, username: updated.username, role: updated.role, enabled: updated.enabled, createdAt: updated.createdAt } }
  }

  @Remote('listSessionOwners')
  async listSessionOwners(): Promise<unknown> {
    if (!this.gateway) throw new Error('Gateway is not running.')
    return { owners: this.gateway.listSessionOwners(), users: this.gateway.listUsers() }
  }

  @Remote('transferOwnership')
  async transferOwnership(request: { sessionId?: unknown, toUserId?: unknown }): Promise<unknown> {
    if (!this.gateway) throw new Error('Gateway is not running.')
    const sessionId = stringOf(request?.sessionId, 'sessionId')
    const toUserId = stringOf(request?.toUserId, 'userId')
    this.gateway.transferOwnership(sessionId, toUserId)
    return { transferred: true, sessionId, ownerUserId: toUserId }
  }

  private async createTunnel(config: RemoteAccessConfig = this.config, token?: string, stcpSecret?: string): Promise<TunnelProvider | undefined> {
    // The switch decides whether the tunnel runs. The provider settings stay saved, so
    // turning the tunnel back on needs no retyping.
    if (!config.tunnelEnabled) return undefined
    if (config.frp) {
      const secret = token ?? await this.resolveCredential(config.frp.tokenSecretRef)
      const stcp = stcpSecret ?? await this.resolveCredential(config.frp.stcpSecretRef)
      if (config.frp.authMethod === 'token' && !secret) throw new Error('FRP token credential could not be resolved.')
      if (config.frp.transport === 'stcp' && !stcp) throw new Error('STCP secret credential could not be resolved.')
      return new FrpTunnelProvider({ gatewayTarget: { host: '127.0.0.1', port: config.listenPort }, frp: config.frp, token: secret, stcpSecret: stcp })
    }
    if (config.customCommandEnabled && config.customCommand) {
      return new CustomCommandTunnelProvider(config.customCommand.command, config.customCommand.args, true)
    }
    return undefined
  }

  private credentials(): Credentials {
    const credentials = this.ctx.get('credentials') as Credentials | undefined
    if (!credentials) throw new Error('DSH credentials service is required when a secret reference is configured.')
    return credentials
  }

  private async resolveCredential(ref: string | undefined): Promise<string | undefined> {
    if (!ref) return undefined
    return (await this.credentials().resolve(ref))?.value
  }

  private async loadUsers(): Promise<UserRecord[]> {
    const users: UserConfig[] = this.config.users ?? []
    const out: UserRecord[] = []
    for (const user of users) {
      const secretRef = user.passwordSecretRef ?? (user.role === 'admin' && user.id === ADMIN_USER_ID ? this.config.adminPasswordSecretRef : undefined)
      const passwordHash = await this.resolveCredential(secretRef)
      out.push({ id: user.id, username: user.username, role: user.role, enabled: user.enabled, createdAt: user.createdAt, passwordHash })
    }
    if (out.length === 0) {
      const legacyHash = await this.resolveCredential(this.config.adminPasswordSecretRef)
      if (legacyHash) out.push({ id: ADMIN_USER_ID, username: 'admin', role: 'admin', enabled: true, createdAt: '1970-01-01T00:00:00.000Z', passwordHash: legacyHash })
    }
    return out
  }

  private async loadPasswordHash(): Promise<string | undefined> {
    const users = await this.loadUsers()
    return users.find((user) => user.role === 'admin')?.passwordHash
  }
}
/** Fold one assignment into the persisted grant list (replacing that user's subset). */
function mergeGrants(grants: readonly WorkspaceGrantConfig[], workspaceId: string, userIds: readonly string[], sessionIds: readonly string[], wholeProject = false): WorkspaceGrantConfig[] {
  const out = grants.map((grant) => ({ ...grant, sessionIds: [...grant.sessionIds] }))
  for (const userId of userIds) {
    const index = out.findIndex((grant) => grant.workspaceId === workspaceId && grant.userId === userId)
    const next = { workspaceId, userId, sessionIds: wholeProject ? [] : [...sessionIds], wholeProject }
    if (index >= 0) out[index] = next
    else out.push(next)
  }
  return out
}
