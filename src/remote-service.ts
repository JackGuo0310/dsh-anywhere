
import { assertSafeConfig, resolveBindAddresses, type RemoteAccessConfig } from './config.js'
import { FrpTunnelProvider } from './tunnel/frp.js'
import { CustomCommandTunnelProvider } from './tunnel/custom-command.js'
import { adoptTunnel, hostedTunnel, releaseTunnel, shutdownTunnel, tunnelKey } from './tunnel/host.js'
import type { TunnelProvider } from './tunnel/types.js'
import { reconcileGateway, releaseGateway, shutdownGateway } from './gateway/host.js'
import type { RemoteGateway } from './gateway/remote-gateway.js'
import { detectTailscale } from './network/tailscale.js'
import { hashPassword } from './security/password.js'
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
    const passwordHash = await this.loadPasswordHash()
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
    this.gateway = await reconcileGateway(this.config, passwordHash, authenticatedUrl)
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
    const passwordHash = this.gateway?.passwordRecord() ?? await this.loadPasswordHash()
    // A remount hands the running child to the next instance, so read the host when this one
    // was already disposed.
    const tunnel = this.tunnel ?? hostedTunnel()
    return {
      configured: redactConfig(this.config),
      running: !!this.gateway,
      bound: this.gateway?.boundAuthorities() ?? [],
      addresses: this.gateway?.listenAddresses() ?? [],
      administratorConfigured: !!passwordHash,
      tunnel: tunnel ? { id: tunnel.id, ...tunnel.status() } : undefined,
    }
  }

  @Remote('saveCommonConfig')
  async saveConfig(request: FullConfigRequest): Promise<unknown> {
    const submitted = objectOf(request?.config)
    const secrets = objectOf(request?.secrets ?? {})
    const administratorConfigured = !!(await this.loadPasswordHash())
    const next = assertSafeConfig({ ...submitted, version: this.config.version, adminConfigured: administratorConfigured })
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
    const entry = editor.entries().find((item) => item.options?.id === 'dsh-remote-access' || item.options?.name === '@dsh-community/dsh-remote-access')
    if (!entry) throw new Error('Remote access configuration entry was not found.')
    await editor.edit(entry, () => ({ ...next }))
    await this.startSavedTunnel(next, token, stcpSecret)
    return { saved: true, secretsUpdated: secretWrites.filter(([ref, value]) => ref && value).length }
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
    const refs = {
      administrator: this.config.adminPasswordSecretRef,
      frpToken: this.config.frp?.tokenSecretRef,
      stcpSecret: this.config.frp?.stcpSecretRef,
    }
    const result: Record<string, unknown> = {}
    for (const [key, ref] of Object.entries(refs)) result[key] = ref ? await credentials.describe(ref) : { configured: false, writable: true }
    return result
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
    const storedHash = await this.loadPasswordHash()
    const runtimeHash = this.gateway?.passwordRecord()
    const initializing = !storedHash && !runtimeHash
    if (!initializing && !this.gateway) throw new Error('Gateway is not running. Start it before changing the administrator password.')
    if (!initializing && typeof request.currentPassword !== 'string') throw new Error('The current administrator password is required.')

    if (initializing) {
      const nextHash = await hashPassword(request.newPassword)
      await this.credentials().set(this.config.adminPasswordSecretRef, nextHash)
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
    return { changed: true, initialized: false, sessionsRevoked: true }
  }

  @Remote('revokeAllSessions')
  async revokeAllSessions(): Promise<unknown> {
    if (!this.gateway) throw new Error('Gateway is not running.')
    this.gateway.revokeAllSessions()
    return { revoked: true }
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

  private async loadPasswordHash(): Promise<string | undefined> {
    return this.resolveCredential(this.config.adminPasswordSecretRef)
  }
}
