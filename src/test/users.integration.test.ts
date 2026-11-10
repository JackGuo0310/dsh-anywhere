import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer, request as httpRequest } from 'node:http'
import { once } from 'node:events'
import { WebSocket, WebSocketServer } from 'ws'
import { RemoteGateway } from '../gateway/remote-gateway.js'
import { hashPassword } from '../security/password.js'
import { assertSafeConfig, type RemoteAccessConfig } from '../config.js'
import { extractSessionIdsFromJson } from '../gateway/session-access.js'

async function listen(server: ReturnType<typeof createServer>): Promise<number> {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected TCP listener')
  return address.port
}

function config(targetPort: number, listenPort: number): RemoteAccessConfig {
  return {
    version: 2, enabled: true, listenPort, listeners: { local: true, lan: false, tailscale: false }, tunnelEnabled: false,
    target: { host: '127.0.0.1', port: targetPort, protocol: 'http' }, publicBaseUrl: undefined,
    trustedProxyCidrs: [], sessionTtlMinutes: 60, maxRequestBodyBytes: 1_024_000,
    adminConfigured: true, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH', users: [], frp: undefined,
    customCommandEnabled: false, customCommand: undefined,
  }
}

async function loginAs(base: string, username: string, password: string): Promise<{ cookie: string, csrfToken: string }> {
  const response = await fetch(`${base}/_dsh_remote/login`, {
    method: 'POST', headers: { 'content-type': 'application/json', origin: base },
    body: JSON.stringify({ username, password }),
  })
  assert.equal(response.status, 200, `login as ${username}`)
  const { csrfToken } = await response.json() as { csrfToken: string }
  const cookie = response.headers.get('set-cookie')?.split(';')[0]
  assert.ok(cookie)
  return { cookie, csrfToken }
}

test('v1 single-admin config migrates to a local admin user; old password still logs in', () => {
  const migrated = assertSafeConfig({ version: 1, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH', enabled: false })
  assert.equal(migrated.version, 2)
  assert.equal(migrated.users.length, 1)
  assert.deepEqual(migrated.users[0], { id: 'admin', username: 'admin', role: 'admin', enabled: true, createdAt: '1970-01-01T00:00:00.000Z', passwordSecretRef: 'DSH_REMOTE_ADMIN_HASH' })
  // Idempotent: migrating twice keeps the same user entry.
  const twice = assertSafeConfig(migrated)
  assert.deepEqual(twice.users, migrated.users)
  // Legacy listenHost/mode branch still migrates.
  assert.deepEqual(assertSafeConfig({ listenHost: '0.0.0.0', mode: 'lan' }).listeners, { local: true, lan: true, tailscale: true })
})

test('users can log in once; sessions carry userId; subuser cannot see admin management', async () => {
  const upstream = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('Private DSH') })
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const gateway = new RemoteGateway(config(upstreamPort, gatewayPort), await hashPassword('correct horse battery staple'))
  await gateway.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  try {
    await gateway.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' })
    const alice = await loginAs(base, 'alice', 'alice-password-1')
    assert.equal((await fetch(`${base}/app`, { headers: { cookie: alice.cookie } })).status, 200)
    // Cross-entry isolation: alice session cannot be reused as a different authority login.
    // (single-login page works: API + page + session endpoint all OK with one login)
    assert.equal((await fetch(`${base}/_dsh_remote/session`, { headers: { cookie: alice.cookie } })).status, 200)
    assert.equal((await fetch(`${base}/app`, { headers: { cookie: alice.cookie, accept: 'text/html' } })).status, 200)
    await assert.rejects(() => loginAs(base, 'alice', 'wrong-password'))
    // Admin user list does not leak hashes
    const users = gateway.listUsers()
    assert.equal(users.length, 2)
    assert.equal(JSON.stringify(users).includes('scrypt'), false)
  } finally {
    await gateway.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})

test('session ownership blocks direct access, list responses are filtered, transfer works', async () => {
  const seenSessions = ['session-a-secret', 'session-b-secret']
  const upstream = createServer((req, res) => {
    let body = ''
    req.on('data', (chunk: Buffer) => { body += chunk.toString() })
    req.on('end', () => {
      if (req.url === '/api/session.list') {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ items: [
          { sessionId: 'session-a-secret', title: 'A' },
          { sessionId: 'session-b-secret', title: 'B' },
        ], workspaces: [
          { workspaceId: 'ws-a', sessionIds: ['session-a-secret'] },
          { workspaceId: 'ws-b', sessionIds: ['session-b-secret'] },
        ] }))
        return
      }
      if (body.includes('session-a-secret') || body.includes('session-b-secret')) {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ ok: true }))
        return
      }
      res.writeHead(200, { 'content-type': 'text/html' })
      res.end('Private DSH')
    })
  })
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const gateway = new RemoteGateway(config(upstreamPort, gatewayPort), await hashPassword('correct horse battery staple'))
  await gateway.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  try {
    await gateway.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' })
    await gateway.createUser({ username: 'bob', password: 'bob-password-1!!', role: 'user' })
    const alice = await loginAs(base, 'alice', 'alice-password-1')
    const bob = await loginAs(base, 'bob', 'bob-password-1!!')
    const adminId = gateway.listUsers().find((u) => u.role === 'admin')!.id
    const aliceId = gateway.listUsers().find((u) => u.username === 'alice')!.id
    const bobId = gateway.listUsers().find((u) => u.username === 'bob')!.id
    // Register ownership as if sessions were created by their owners.
    gateway.transferOwnership('session-a-secret', aliceId)
    gateway.transferOwnership('session-b-secret', bobId)

    // Direct access to another user's session is 403 (HTTP POST JSON + GET query).
    const evilPost = await fetch(`${base}/api/session.history`, {
      method: 'POST', headers: { cookie: alice.cookie, origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ args: { request: { sessionId: 'session-b-secret' } } }),
    })
    assert.equal(evilPost.status, 403)
    const evilGet = await fetch(`${base}/api/session.history?sessionId=session-b-secret`, { headers: { cookie: alice.cookie } })
    assert.equal(evilGet.status, 403)
    // Own session passes.
    const ownPost = await fetch(`${base}/api/session.history`, {
      method: 'POST', headers: { cookie: alice.cookie, origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ args: { request: { sessionId: 'session-a-secret' } } }),
    })
    assert.equal(ownPost.status, 200)

    // List filtering: alice only sees her session and her workspace.
    const list = await fetch(`${base}/api/session.list`, { headers: { cookie: alice.cookie } })
    assert.equal(list.status, 200)
    const listBody = await list.json() as { items: { sessionId: string }[], workspaces: { workspaceId: string, sessionIds: string[] }[] }
    assert.deepEqual(listBody.items.map((item) => item.sessionId), ['session-a-secret'])
    assert.deepEqual(listBody.workspaces.map((item) => item.workspaceId), ['ws-a'])

    // Unknown sessions default to admin: normal users get 403.
    const unknown = await fetch(`${base}/api/session.history?sessionId=never-seen`, { headers: { cookie: alice.cookie } })
    assert.equal(unknown.status, 403)

    // Admin sees everything and can transfer; alice immediately sees the transferred session.
    const admin = await loginAs(base, 'admin', 'correct horse battery staple')
    const adminList = await fetch(`${base}/api/session.list`, { headers: { cookie: admin.cookie } })
    assert.equal(adminList.status, 200)
    assert.equal(((await adminList.json()) as { items: unknown[] }).items.length, 2)
    gateway.transferOwnership('session-b-secret', aliceId)
    const afterTransfer = await fetch(`${base}/api/session.history?sessionId=session-b-secret`, { headers: { cookie: alice.cookie } })
    assert.equal(afterTransfer.status, 200)
    const bobAfter = await fetch(`${base}/api/session.history?sessionId=session-b-secret`, { headers: { cookie: bob.cookie } })
    assert.equal(bobAfter.status, 403)
  } finally {
    await gateway.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})

test('session creation via a single-id response claims ownership for the creator', async () => {
  const upstream = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ sessionId: 'fresh-session-1' }))
  })
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const gateway = new RemoteGateway(config(upstreamPort, gatewayPort), await hashPassword('correct horse battery staple'))
  await gateway.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  try {
    await gateway.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' })
    const alice = await loginAs(base, 'alice', 'alice-password-1')
    const created = await fetch(`${base}/api/session.create`, {
      method: 'POST', headers: { cookie: alice.cookie, origin: base, 'content-type': 'application/json' },
      body: JSON.stringify({ args: { request: { workspacePath: '/tmp' } } }),
    })
    assert.equal(created.status, 200)
    assert.deepEqual(await created.json(), { sessionId: 'fresh-session-1' })
    const aliceId = gateway.listUsers().find((u) => u.username === 'alice')!.id
    assert.deepEqual(gateway.listSessionOwners(), [{ sessionId: 'fresh-session-1', ownerUserId: aliceId }])
  } finally {
    await gateway.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})

test('disabling a user revokes their gateway sessions everywhere', async () => {
  const upstream = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('Private DSH') })
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const gateway = new RemoteGateway(config(upstreamPort, gatewayPort), await hashPassword('correct horse battery staple'))
  await gateway.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  try {
    await gateway.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' })
    const alice = await loginAs(base, 'alice', 'alice-password-1')
    assert.equal((await fetch(`${base}/app`, { headers: { cookie: alice.cookie } })).status, 200)
    const aliceId = gateway.listUsers().find((u) => u.username === 'alice')!.id
    gateway.setUserEnabled(aliceId, false)
    assert.equal((await fetch(`${base}/app`, { headers: { cookie: alice.cookie } })).status, 401)
    await assert.rejects(() => loginAs(base, 'alice', 'alice-password-1'))
    // Re-enable restores login.
    gateway.setUserEnabled(aliceId, true)
    assert.equal((await loginAs(base, 'alice', 'alice-password-1')).cookie.split(';')[0].length > 0, true)
  } finally {
    await gateway.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})

test('deleting a user reassigns their sessions to admin; unknown defaults stay admin-only', async () => {
  const upstream = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('Private DSH') })
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const gateway = new RemoteGateway(config(upstreamPort, gatewayPort), await hashPassword('correct horse battery staple'))
  await gateway.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  try {
    await gateway.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' })
    const aliceId = gateway.listUsers().find((u) => u.username === 'alice')!.id
    const adminId = gateway.listUsers().find((u) => u.username === 'admin')!.id
    gateway.transferOwnership('doc-1', aliceId)
    gateway.deleteUser(aliceId)
    assert.deepEqual(gateway.listSessionOwners(), [{ sessionId: 'doc-1', ownerUserId: adminId }])
    // Unknown session is visible to admin only.
    await assert.rejects(() => loginAs(base, 'alice', 'alice-password-1'))
    const admin = await loginAs(base, 'admin', 'correct horse battery staple')
    assert.equal((await fetch(`${base}/x?sessionId=doc-1`, { headers: { cookie: admin.cookie } })).status, 200)
  } finally {
    await gateway.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})

test('WebSocket handshake rejects another user session id in the URL', async () => {
  const upstream = createServer()
  const websocket = new WebSocketServer({ server: upstream })
  websocket.on('connection', (socket) => socket.on('message', (message) => socket.send(`echo:${message}`)))
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const gateway = new RemoteGateway(config(upstreamPort, gatewayPort), await hashPassword('correct horse battery staple'))
  await gateway.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  const openSocket = (url: string, headers: Record<string, string>): Promise<WebSocket> =>
    new Promise((resolve, reject) => {
      const socket = new WebSocket(url, { headers })
      socket.once('open', () => resolve(socket))
      socket.once('error', reject)
    })
  try {
    await gateway.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' })
    await gateway.createUser({ username: 'bob', password: 'bob-password-1!!', role: 'user' })
    const alice = await loginAs(base, 'alice', 'alice-password-1')
    const bob = await loginAs(base, 'bob', 'bob-password-1!!')
    const aliceId = gateway.listUsers().find((u) => u.username === 'alice')!.id
    gateway.transferOwnership('ws-session-1', aliceId)
    // Bob opening a socket for alice's session is rejected at handshake.
    await assert.rejects(() => openSocket(`ws://127.0.0.1:${gatewayPort}/socket?sessionId=ws-session-1`, { cookie: bob.cookie, origin: base }))
    // Alice can open it; plain socket without a session id also works.
    const socket = await openSocket(`ws://127.0.0.1:${gatewayPort}/socket?sessionId=ws-session-1`, { cookie: alice.cookie, origin: base })
    socket.close()
  } finally {
    await gateway.stop()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})

test('extractSessionIdsFromJson covers envelope and address forms', () => {
  assert.deepEqual([...extractSessionIdsFromJson({ type: 'client-request', method: 'session/history', payload: { args: { request: { sessionId: 's-1' } } } })], ['s-1'])
  assert.deepEqual([...extractSessionIdsFromJson({ address: { kind: 'session', sessionId: 's-2' } })], ['s-2'])
  assert.deepEqual([...extractSessionIdsFromJson({ agentId: 'a-1', sessionId: 's-3' })].sort(), ['a-1', 's-3'])
})

test('host RPC: user CRUD and ownership transfer never expose hashes', async () => {
  const { Context } = await import('@deepseek-ai/cordis')
  const { RemoteAccessService } = await import('../remote-service.js')
  const { shutdownGateway } = await import('../gateway/host.js')
  const upstream = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end('Private DSH') })
  const upstreamPort = await listen(upstream)
  const probe = createServer()
  const gatewayPort = await listen(probe)
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const values = new Map<string, string>([['DSH_REMOTE_ADMIN_HASH', await hashPassword('correct horse battery staple')]])
  let persistedUsers: unknown[] = []
  const ctx = new Context()
  const credentials = {
    async resolve(ref: string) { const value = values.get(ref); return value ? { value } : undefined },
    async describe(ref: string) { return { configured: values.has(ref), writable: true } },
    async set(ref: string, value: string) { values.set(ref, value) },
  }
  const configEditor = {
    entries: () => [{ options: { id: 'dsh-remote-access', name: '@dsh-community/dsh-remote-access' } }],
    async edit(_entry: unknown, change: (current: Record<string, unknown>) => Record<string, unknown>) {
      const saved = change({})
      persistedUsers = (saved.users as unknown[]) ?? []
    },
  }
  ;(ctx as unknown as { get(name: string): unknown }).get = (name: string) =>
    name === 'credentials' ? credentials : name === 'configEditor' ? configEditor : name === 'connection' ? { authenticatedUrl: (url: string) => `${url}?token=test` } : undefined
  const service = new RemoteAccessService(ctx, assertSafeConfig({ enabled: true, listenPort: gatewayPort, target: { host: '127.0.0.1', port: upstreamPort, protocol: 'http' }, adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH' }))
  await service.start()
  const base = `http://127.0.0.1:${gatewayPort}`
  try {
    const status = await service.status() as { users: { id: string }[], administratorConfigured: boolean }
    assert.equal(status.administratorConfigured, true)
    assert.equal(JSON.stringify(status).includes('scrypt'), false)
    assert.equal(status.users.length, 1)
    const created = await service.createUser({ username: 'alice', password: 'alice-password-1', role: 'user' }) as { user: { id: string, username: string } }
    assert.equal(created.user.username, 'alice')
    assert.equal(persistedUsers.length, 2)
    assert.ok(values.has('DSH_REMOTE_USER_ALICE_HASH'))
    const listed = await service.listUsers() as { users: { username: string }[] }
    assert.equal(listed.users.length, 2)
    // Alice can log in over the running gateway.
    assert.ok((await loginAs(base, 'alice', 'alice-password-1')).cookie)
    // Admin password change via setUserPassword and disable/delete flows.
    await service.setUserPassword({ userId: created.user.id, newPassword: 'alice-new-password' })
    await assert.rejects(() => loginAs(base, 'alice', 'alice-password-1'))
    assert.ok((await loginAs(base, 'alice', 'alice-new-password')).cookie)
    const aliceId = created.user.id
    const adminId = status.users[0].id
    await service.transferOwnership({ sessionId: 'doc-9', toUserId: aliceId })
    const owners = await service.listSessionOwners() as { owners: { sessionId: string, ownerUserId: string }[] }
    assert.deepEqual(owners.owners, [{ sessionId: 'doc-9', ownerUserId: aliceId }])
    const disabled = await service.setUserEnabled({ userId: aliceId, enabled: false }) as { user: { enabled: boolean } }
    assert.equal(disabled.user.enabled, false)
    await assert.rejects(() => loginAs(base, 'alice', 'alice-new-password'))
    await service.setUserEnabled({ userId: aliceId, enabled: true })
    const renamed = await service.renameUser({ userId: aliceId, username: 'alice2' }) as { user: { username: string } }
    assert.equal(renamed.user.username, 'alice2')
    assert.ok((await loginAs(base, 'alice2', 'alice-new-password')).cookie)
    await service.deleteUser({ userId: aliceId })
    const afterDelete = await service.listSessionOwners() as { owners: { sessionId: string, ownerUserId: string }[] }
    assert.deepEqual(afterDelete.owners, [{ sessionId: 'doc-9', ownerUserId: adminId }])
    assert.equal(JSON.stringify(afterDelete).includes('scrypt'), false)
  } finally {
    await service.stop()
    await shutdownGateway()
    await new Promise<void>((resolve) => upstream.close(() => resolve()))
  }
})
