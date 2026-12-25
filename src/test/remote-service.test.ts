import test from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { RemoteAccessService } from '../remote-service.js'
import { hostedGateway, hostTiming, shutdownGateway } from '../gateway/host.js'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
import { assertSafeConfig, isTailscaleAddress } from '../config.js'
import { verifyPassword, hashPassword } from '../security/password.js'

async function freePort(): Promise<number> {
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const address = probe.address()
  if (!address || typeof address === 'string') throw new Error('Expected bound port')
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  return address.port
}

test('a bind failure leaves no gateway behind and the port is reusable', async () => {
  const port = await freePort()
  const config = assertSafeConfig({ enabled: true, listenPort: port, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' })
  const blocker = createServer()
  blocker.listen(port, '127.0.0.1')
  await once(blocker, 'listening')
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials' ? { resolve: async () => undefined } : undefined
  const service = new RemoteAccessService(ctx, config)
  try {
    await assert.rejects(() => service.start(), /EADDRINUSE/)
    assert.equal(hostedGateway(), undefined, 'a failed start must not leave a hosted gateway')
    assert.equal((await service.status() as { running: boolean }).running, false)
  } finally {
    await new Promise<void>((resolve) => blocker.close(() => resolve()))
  }
  await service.start()
  assert.equal((await service.status() as { running: boolean }).running, true)
  await service.stop()
  assert.equal(hostedGateway(), undefined)
  await service.stop()
})

test('a configuration remount re-adopts the running gateway instead of restarting it', async () => {
  const port = await freePort()
  const context = () => {
    const ctx = new Context()
    ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
      ? { resolve: async () => undefined }
      : undefined
    return ctx
  }
  const config = assertSafeConfig({ enabled: true, listenPort: port, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' })
  const first = new RemoteAccessService(context(), config)
  await first.start()
  const running = hostedGateway()
  assert.ok(running)
  try {
    // What the Loader does on save: dispose the old plugin instance, then apply the new config.
    first.release()
    const second = new RemoteAccessService(context(), assertSafeConfig({ enabled: true, listenPort: port, sessionTtlMinutes: 30, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
    await second.start()
    assert.equal(hostedGateway(), running, 'the running gateway must survive a configuration save')
    assert.deepEqual(running.listenAddresses(), ['127.0.0.1'])
    await second.stop()
  } finally {
    await shutdownGateway()
  }
  assert.equal(hostedGateway(), undefined)
})

test('a disposal whose re-apply is delayed still keeps the gateway', async () => {
  const port = await freePort()
  const context = () => {
    const ctx = new Context()
    ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
      ? { resolve: async () => undefined }
      : undefined
    return ctx
  }
  const config = assertSafeConfig({ enabled: true, listenPort: port, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' })
  const service = new RemoteAccessService(context(), config)
  await service.start()
  const running = hostedGateway()
  const timing = { ...hostTiming }
  hostTiming.recentReconcileMs = 0
  hostTiming.releaseGraceMs = 40
  try {
    // Dispose first, apply second: the deferred stop must be cancelled by the re-apply.
    service.release()
    const second = new RemoteAccessService(context(), config)
    await second.start()
    await delay(120)
    assert.equal(hostedGateway(), running, 'a delayed re-apply must still keep the running gateway')
    await second.stop()
  } finally {
    hostTiming.recentReconcileMs = timing.recentReconcileMs
    hostTiming.releaseGraceMs = timing.releaseGraceMs
    await shutdownGateway()
  }
})

test('a disposal with no re-apply stops the gateway after the grace period', async () => {
  const port = await freePort()
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
    ? { resolve: async () => undefined }
    : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ enabled: true, listenPort: port, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
  await service.start()
  const timing = { ...hostTiming }
  hostTiming.recentReconcileMs = 0
  hostTiming.releaseGraceMs = 40
  try {
    service.release()
    assert.equal(hostedGateway() !== undefined, true, 'the gateway survives until the grace period elapses')
    await delay(150)
    assert.equal(hostedGateway(), undefined, 'an abandoned disposal must stop the gateway')
  } finally {
    hostTiming.recentReconcileMs = timing.recentReconcileMs
    hostTiming.releaseGraceMs = timing.releaseGraceMs
    await shutdownGateway()
  }
})

test('turning the tunnel switch off stops the tunnel but keeps its settings', async () => {
  const port = await freePort()
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
    ? { resolve: async () => ({ value: 'token' }), describe: async () => ({ configured: true, writable: true }), set: async () => {} }
    : undefined
  const frp = { executablePath: process.execPath, serverAddress: 'frps.example.test', serverPort: 7000, authMethod: 'token' as const, tokenSecretRef: 'DSH_REMOTE_FRP_TOKEN', transport: 'http' as const, customDomain: 'dsh.example.com', tlsEnabled: true, startWithDsh: false }
  const service = new RemoteAccessService(ctx, assertSafeConfig({ enabled: true, listenPort: port, tunnelEnabled: false, frp, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
  await service.start()
  try {
    assert.equal((await service.status() as { tunnel?: unknown }).tunnel, undefined, 'a disabled tunnel must not run')
    await assert.rejects(() => service.startTunnel(), /tunnel provider/i)
  } finally {
    await service.stop()
  }
  // The provider settings survive the switch, so re-enabling needs no retyping.
  assert.equal(assertSafeConfig({ frp, tunnelEnabled: false }).frp?.customDomain, 'dsh.example.com')
})

test('network discovery never lists a Tailscale address under LAN', async () => {
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = () => undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ listenPort: 4173 }))
  const { lanIpv4 } = await service.discoverNetwork() as { lanIpv4: string[] }
  // Tailscale addresses belong to their own access mode and are bound separately.
  assert.equal(lanIpv4.some((address) => isTailscaleAddress(address)), false)
})

test('initial administrator password can be stored while gateway is stopped', async () => {
  const values = new Map<string, string>()
  const ctx = new Context()
  const credentials = {
    async resolve(ref: string) {
      const value = values.get(ref)
      return value === undefined ? undefined : { value }
    },
    async set(ref: string, value: string) { values.set(ref, value) },
  }
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials' ? credentials : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({
    adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH',
  }))

  assert.deepEqual(await service.changePassword({ newPassword: 'ten-chars!' }), {
    changed: true,
    initialized: true,
    sessionsRevoked: false,
  })
  const hash = values.get('DSH_REMOTE_ADMIN_HASH')
  assert.ok(hash)
  assert.equal(await verifyPassword('ten-chars!', hash), true)
  await assert.rejects(() => service.changePassword({ newPassword: 'replacement password' }), /Gateway is not running/)
})

test('common settings are persisted through configEditor', async () => {
  const values = new Map([['DSH_REMOTE_ADMIN_HASH', 'configured-hash']])
  let saved: Record<string, unknown> | undefined
  const ctx = new Context()
  const credentials = {
    async resolve(ref: string) { const value = values.get(ref); return value ? { value } : undefined },
    async describe(ref: string) { return { configured: values.has(ref), writable: true } },
    async set(ref: string, value: string) { values.set(ref, value) },
  }
  const configEditor = {
    entries: () => [{ options: { id: 'dsh-remote-access', name: '@jackguo0310/dsh-anywhere' } }],
    async edit(_entry: unknown, change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>) { saved = change({ enabled: false }, {}) },
  }
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials' ? credentials : name === 'configEditor' ? configEditor : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
  assert.deepEqual(await service.saveConfig({ config: { enabled: true, listeners: { local: true, lan: true, tailscale: false }, listenPort: 4173, target: { host: '127.0.0.1', port: 3080, protocol: 'http' }, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' } }), { saved: true, secretsUpdated: 0 })
  assert.equal(saved?.enabled, true)
  assert.deepEqual(saved?.listeners, { local: true, lan: true, tailscale: false })
  assert.equal(saved?.listenPort, 4173)
  assert.deepEqual(saved?.target, { host: '127.0.0.1', port: 3080, protocol: 'http' })
  assert.equal(saved?.adminConfigured, true)
})

test('full FRP settings and new secrets are persisted without returning secret values', async () => {
  const values = new Map([['DSH_REMOTE_ADMIN_HASH', 'configured-hash']])
  let saved: Record<string, unknown> | undefined
  const ctx = new Context()
  const credentials = {
    async resolve(ref: string) { const value = values.get(ref); return value ? { value } : undefined },
    async describe(ref: string) { return { configured: values.has(ref), writable: true } },
    async set(ref: string, value: string) { values.set(ref, value) },
  }
  const configEditor = {
    entries: () => [{ options: { id: 'dsh-remote-access' } }],
    async edit(_entry: unknown, change: (current: Record<string, unknown>) => Record<string, unknown>) { saved = change({}) },
  }
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials' ? credentials : name === 'configEditor' ? configEditor : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
  const config = {
    enabled: false, mode: 'tunnel', listenHost: '127.0.0.1', listenPort: 4173,
    target: { host: '127.0.0.1', port: 3080, protocol: 'http' }, publicBaseUrl: 'https://dsh.example.com',
    adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH', trustedProxyCidrs: ['127.0.0.1'], sessionTtlMinutes: 60,
    maxRequestBodyBytes: 2048, frp: { executablePath: process.execPath, serverAddress: 'frp.example.com', serverPort: 7000, authMethod: 'token', tokenSecretRef: 'DSH_REMOTE_FRP_TOKEN', transport: 'https', customDomain: 'dsh.example.com', tlsEnabled: true, startWithDsh: false },
  }
  const result = await service.saveConfig({ config, secrets: { frpToken: 'top-secret-token' } })
  assert.deepEqual(result, { saved: true, secretsUpdated: 1 })
  assert.equal(values.get('DSH_REMOTE_FRP_TOKEN'), 'top-secret-token')
  assert.deepEqual((saved?.frp as Record<string, unknown>).tokenSecretRef, 'DSH_REMOTE_FRP_TOKEN')
  assert.equal(JSON.stringify(saved).includes('top-secret-token'), false)
})

test('saving configuration remounts the gateway on the new listener without a DSH restart', async () => {
  const values = new Map([['DSH_REMOTE_ADMIN_HASH', 'configured-hash']])
  let persisted: Record<string, unknown> = {}
  let reconciliations = 0
  const targetPort = await freePort()
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
    ? {
        async resolve(ref: string) { const value = values.get(ref); return value ? { value } : undefined },
        async describe(ref: string) { return { configured: values.has(ref), writable: true } },
        async set(ref: string, value: string) { values.set(ref, value) },
      }
    : name === 'configEditor'
      ? {
    entries: () => [{ options: { id: 'dsh-remote-access', name: '@jackguo0310/dsh-anywhere' } }],
          async edit(_entry: unknown, change: (current: Record<string, unknown>) => Record<string, unknown>) {
            persisted = change(persisted)
            reconciliations++
          },
        }
      : undefined

  const mount = (config: Record<string, unknown>) => {
    const mounted = new Context()
    ;(mounted as unknown as { get(name: string): unknown }).get = ctx.get.bind(ctx)
    return new RemoteAccessService(mounted, assertSafeConfig(config))
  }
  const common = { enabled: true, target: { host: '127.0.0.1', port: targetPort, protocol: 'http' }, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }
  const before = mount({ ...common, listenPort: await freePort() })
  await before.start()
  assert.equal((await before.status() as { running: boolean }).running, true)

  const nextPort = await freePort()
  assert.deepEqual(await before.saveConfig({ config: { enabled: true, listenPort: nextPort, target: { host: '127.0.0.1', port: targetPort, protocol: 'http' }, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' } }), { saved: true, secretsUpdated: 0 })
  assert.equal(reconciliations, 1)
  assert.equal(persisted.listenPort, nextPort)
  // Loader remounts the plugin for the new configuration; the released port must be free again.
  await before.stop()

  // Loader remounts the plugin from the persisted configuration, so the new listener
  // becomes active without restarting DSH, and the released port is immediately reusable.
  const after = mount(persisted)
  await after.start()
  try {
    const status = await after.status() as { running: boolean, configured: { listenPort: number } }
    assert.equal(status.running, true)
    assert.equal(status.configured.listenPort, nextPort)
    const health = await fetch(`http://127.0.0.1:${nextPort}/_dsh_remote/health`)
    assert.equal(health.status, 200)
    assert.deepEqual(await health.json(), { status: 'ok' })
  } finally {
    await after.stop()
  }
  const released = await new Promise<number>((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(nextPort, '127.0.0.1', () => probe.close((error) => error ? reject(error) : resolve(nextPort)))
  })
  assert.equal(released, nextPort)
})

test('full configuration rejects invalid public tunnel settings before persistence', async () => {
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials' ? { resolve: async () => ({ value: 'hash' }), describe: async () => ({ configured: true, writable: true }), set: async () => {} } : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
  await assert.rejects(() => service.saveConfig({ config: { mode: 'tunnel', publicBaseUrl: 'http://unsafe.example.com', adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' } }), /HTTPS publicBaseUrl/)
})

test('saving "start with DSH" starts the tunnel on that save and a remount re-adopts it', async () => {
  const port = await freePort()
  const values = new Map([['DSH_REMOTE_ADMIN_HASH', 'configured-hash']])
  const configEditor = {
    entries: () => [{ options: { id: 'dsh-remote-access' } }],
    async edit(_entry: unknown, change: (current: Record<string, unknown>) => Record<string, unknown>) { change({}) },
  }
  const mount = () => {
    const ctx = new Context()
    const credentials = {
      async resolve(ref: string) { const value = values.get(ref); return value ? { value } : undefined },
      async describe(ref: string) { return { configured: values.has(ref), writable: true } },
      async set(ref: string, value: string) { values.set(ref, value) },
    }
    ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
      ? credentials
      : name === 'configEditor' ? configEditor
        : undefined
    return new RemoteAccessService(ctx, assertSafeConfig(config))
  }
  const config = {
    enabled: true,
    listenPort: port,
    listeners: { local: true, lan: false, tailscale: false },
    adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH',
    tunnelEnabled: true,
    publicBaseUrl: 'https://dsh.example.com',
    customCommandEnabled: true,
    customCommand: { command: process.execPath, args: ['-e', 'setTimeout(() => {}, 60000)'] },
  }
  const first = mount()
  try {
    await first.saveConfig({ config })
    const started = (await first.status() as { tunnel?: { state: string, pid?: number } }).tunnel
    assert.equal(started?.state, 'running', 'the save that enables it must start the child')
    // A configuration save disposes and re-applies the plugin: the child must survive that.
    first.release()
    const second = mount()
    await second.start()
    const adopted = (await second.status() as { tunnel?: { state: string, pid?: number } }).tunnel
    assert.equal(adopted?.pid, started?.pid, 'a remount re-adopts the running child')
    await second.stop()
  } finally {
    await first.stop()
  }
})

test('the assignment picker lists the Host project registry', async () => {
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'workspaceRegistry'
    ? { list: () => [{ id: 'w1', title: '项目一', path: 'D:/one', sessionIds: ['s1', 's2'] }, { id: 'w2', sessionIds: [] }] }
    : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ listenPort: 4173 }))
  // DSH has no `workspace/list` Remote endpoint; the picker reads this Host method instead.
  assert.deepEqual(await service.listWorkspaces(), {
    workspaces: [
      { workspaceId: 'w1', title: '项目一', path: 'D:/one', sessionIds: ['s1', 's2'] },
      { workspaceId: 'w2', title: 'w2', path: '', sessionIds: [] },
    ],
  })
})

test('the assignment picker reads a DSH 0.4 workspace directory from its default environment', async () => {
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'workspaceRegistry'
    ? {
        list: () => [
          { id: 'w4', title: '项目四', defaultEnvironmentId: 'env-4', sessionIds: ['s4'] },
          { id: 'w5', title: '', defaultEnvironmentId: 'env-missing', path: 'D:/fallback', sessionIds: [] },
        ],
        environments: {
          mainDirectory: (id: string) => {
            if (id === 'env-4') return 'D:/four'
            throw new Error('environment unknown')
          },
        },
      }
    : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ listenPort: 4173 }))
  assert.deepEqual(await service.listWorkspaces(), {
    workspaces: [
      { workspaceId: 'w4', title: '项目四', path: 'D:/four', sessionIds: ['s4'] },
      { workspaceId: 'w5', title: 'D:/fallback', path: 'D:/fallback', sessionIds: [] },
    ],
  })
})

test('upstream authentication collects the entry URL published for every exchange', async () => {
  const issued = 'dsh-auth-example=v1.secret.signature'
  const upstreamPort = await freePort()
  const upstream = createServer((req, res) => {
    if (req.url === '/?token=published-token' && req.headers.host === `127.0.0.1:${upstreamPort}`) {
      res.writeHead(303, { location: './', 'set-cookie': `${issued}; Path=/; HttpOnly` })
      res.end()
      return
    }
    res.writeHead(req.headers.cookie === issued ? 200 : 401, { 'content-type': 'text/html; charset=utf-8' })
    res.end('<h1>Private DSH</h1>')
  })
  upstream.listen(upstreamPort, '127.0.0.1')
  await once(upstream, 'listening')
  const passwordHash = await hashPassword('correct horse battery staple')
  const webServer = {}
  const published: string[] = []
  const ctx = new Context()
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) => name === 'credentials'
    ? { resolve: async (ref: string) => ref === 'DSH_REMOTE_ADMIN_HASH' ? { value: passwordHash } : undefined }
    : name === 'webServer' ? webServer : undefined
  // The host publishes its entry URL on the event bus with the WebServer as subject.
  const on = ctx.on.bind(ctx) as unknown as (name: string, listener: (baseUrl: string, entries: { url: string }[]) => void) => void
  on('webserver/entry-url', (baseUrl, entries) => {
    published.push(baseUrl)
    entries.push({ url: `${baseUrl}?token=published-token` })
  })
  const port = await freePort()
  const service = new RemoteAccessService(ctx, assertSafeConfig({
    enabled: true, listenPort: port, target: { host: '127.0.0.1', port: upstreamPort, protocol: 'http' }, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH',
  }))
  const base = `http://127.0.0.1:${port}`
  const login = async () => {
    const response = await fetch(`${base}/_dsh_remote/login`, {
      method: 'POST', headers: { 'content-type': 'application/json', origin: base },
      body: JSON.stringify({ username: 'admin', password: 'correct horse battery staple' }),
    })
    assert.equal(response.status, 200)
    const cookie = response.headers.get('set-cookie')?.split(';')[0]
    assert.ok(cookie)
    return cookie
  }
  await service.start()
  try {
    const page = await fetch(`${base}/`, { headers: { cookie: await login(), accept: 'text/html' } })
    assert.match(await page.text(), /Private DSH/)
    // The published base stays the gateway's loopback target, which the exchange validates.
    assert.deepEqual(published, [`http://127.0.0.1:${upstreamPort}/`])
    // The launch token changes with every host process, so a new session must not reuse a URL.
    service.revokeAllSessions()
    assert.match(await (await fetch(`${base}/`, { headers: { cookie: await login(), accept: 'text/html' } })).text(), /Private DSH/)
    assert.equal(published.length, 2)
  } finally {
    await service.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})
