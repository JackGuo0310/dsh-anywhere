import test from 'node:test'
import assert from 'node:assert/strict'
import { MuxFilter } from '../gateway/session-access.js'

type RawWorkspace = {
  workspaceId: string
  defaultEnvironmentId: string
  path: string
  title: string
  sessionIds: string[]
  createdAt: string
  updatedAt: string
}
type RawEnvironment = {
  environmentId: string
  resources: Array<{ kind: 'dir', path: string }>
  createdAt: string
  updatedAt: string
}

const workspace = (id: string, environmentId: string, sessions: string[], path = `/work/${id}`): RawWorkspace => ({
  workspaceId: id, defaultEnvironmentId: environmentId, path, title: id, sessionIds: sessions, createdAt: '', updatedAt: '',
})
const environment = (id: string, path: string, updatedAt = '2026-01-01T00:00:00.000Z'): RawEnvironment => ({
  environmentId: id, resources: [{ kind: 'dir', path }], createdAt: '2026-01-01T00:00:00.000Z', updatedAt,
})

function filterFor(visibleSessions: string[], visibleWorkspaces: string[]) {
  const filter = new MuxFilter({
    isSessionVisible: (id) => visibleSessions.includes(id),
    isWorkspaceVisible: (row) => visibleWorkspaces.includes(row.workspaceId),
  })
  filter.noteClientMessage({ type: 'open', streamId: 's1', endpoint: 'workspace/follow' })
  return (value: unknown) => filter.filterServerMessage({ type: 'item', streamId: 's1', value }) as { value: { type: string, value: Record<string, any> } }
}

test('workspace/follow baseline carries a default environment for each delivered DSH 0.4 workspace', () => {
  const send = filterFor(['session-a'], ['ws-a', 'ws-new'])
  const baseline = {
    type: 'baseline',
    value: {
      items: [
        workspace('ws-a', 'env-a', ['session-a', 'session-b']),
        workspace('ws-b', 'env-b', ['session-b']),
        workspace('ws-admin', 'env-admin', []),
        workspace('ws-new', 'env-new', []),
      ],
      environments: [
        environment('env-a', '/work/ws-a'),
        environment('env-b', '/work/ws-b'),
        environment('env-admin', '/work/ws-admin'),
        environment('env-new', '/work/ws-new'),
      ],
      archivedSessionIds: ['session-a', 'session-b'],
      pinnedSessionIds: ['session-b'],
    },
  }
  const frame = send(baseline)
  assert.equal(frame.value.type, 'baseline')
  const value = frame.value.value
  assert.deepEqual(value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-a', 'ws-new'])
  assert.deepEqual(value.items[0].sessionIds, ['session-a'])
  // One environment per visible workspace, in the same order; no hidden project's environment.
  assert.deepEqual(value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a', 'env-new'])
  assert.deepEqual(value.environments[0].resources, [{ kind: 'dir', path: '/work/ws-a' }])
  assert.deepEqual(value.archivedSessionIds, ['session-a'])
  assert.deepEqual(value.pinnedSessionIds, [])
})

test('workspace/follow keeps DSH 0.4 environment increments consistent with filtered workspaces', () => {
  const send = filterFor(['session-a', 'session-c'], ['ws-a', 'ws-c'])
  const first = send({
    type: 'baseline',
    value: {
      items: [workspace('ws-a', 'env-a', ['session-a']), workspace('ws-admin', 'env-admin', [])],
      environments: [environment('env-a', '/work/ws-a'), environment('env-admin', '/work/ws-admin')],
      archivedSessionIds: [], pinnedSessionIds: [],
    },
  })
  assert.equal(first.value.type, 'baseline')
  assert.deepEqual(first.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a'])

  // Updating a visible workspace's folder: the environment frame arrives first, then the workspace upsert.
  const updated = environment('env-a', '/work/ws-a2', '2026-01-02T00:00:00.000Z')
  const envFrame = send({ type: 'environment', environment: updated })
  assert.equal(envFrame.value.type, 'replace')
  assert.deepEqual(envFrame.value.value.environments, [updated])
  const moved = send({ type: 'upsert', workspace: workspace('ws-a', 'env-a', ['session-a'], '/work/ws-a2') })
  assert.equal(moved.value.value.items[0].path, '/work/ws-a2')
  assert.deepEqual(moved.value.value.environments, [updated])

  // A hidden project's environment update or upsert never reaches the subuser's baseline.
  const hiddenUpdate = environment('env-admin', '/work/private', '2026-01-03T00:00:00.000Z')
  const hiddenFrames = [
    send({ type: 'environment', environment: hiddenUpdate }),
    send({ type: 'upsert', workspace: workspace('ws-admin', 'env-admin', [], '/work/private') }),
    send({ type: 'environmentRemoved', environmentId: 'env-admin' }),
  ]
  for (const hidden of hiddenFrames) {
    assert.deepEqual(hidden.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a'])
    assert.deepEqual(hidden.value.value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-a'])
  }

  // A new visible workspace: its environment precedes the upsert; only after both
  // arrive does the complete baseline expose the pair.
  const envC = environment('env-c', '/work/ws-c')
  const beforeUpsert = send({ type: 'environment', environment: envC })
  assert.deepEqual(beforeUpsert.value.value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-a'])
  assert.deepEqual(beforeUpsert.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a'])
  const added = send({ type: 'upsert', workspace: workspace('ws-c', 'env-c', ['session-c']) })
  assert.deepEqual(added.value.value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-a', 'ws-c'])
  assert.deepEqual(added.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a', 'env-c'])

  // Reorder keeps environments aligned with the workspace order.
  const ordered = send({ type: 'order', workspaceIds: ['ws-admin', 'ws-c', 'ws-a'] })
  assert.deepEqual(ordered.value.value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-c', 'ws-a'])
  assert.deepEqual(ordered.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-c', 'env-a'])

  // Deleting the environment first removes both halves from the synthesized
  // baseline (the browser never receives a workspace without its environment);
  // the following remove frame leaves it removed.
  const envRemoved = send({ type: 'environmentRemoved', environmentId: 'env-c' })
  assert.deepEqual(envRemoved.value.value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-a'])
  assert.deepEqual(envRemoved.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a'])
  const removed = send({ type: 'remove', workspaceId: 'ws-c' })
  assert.deepEqual(removed.value.value.items.map((item: RawWorkspace) => item.workspaceId), ['ws-a'])
  assert.deepEqual(removed.value.value.environments.map((item: RawEnvironment) => item.environmentId), ['env-a'])
})

test('workspace/follow keeps filtering archived and pinned session ids incrementally', () => {
  const send = filterFor(['session-a'], ['ws-a'])
  send({
    type: 'baseline',
    value: {
      items: [workspace('ws-a', 'env-a', ['session-a'])],
      environments: [environment('env-a', '/work/ws-a')],
      archivedSessionIds: [], pinnedSessionIds: [],
    },
  })
  const archived = send({ type: 'archived', archivedSessionIds: ['session-a', 'session-b'] })
  assert.deepEqual(archived.value.value.archivedSessionIds, ['session-a'])
  const pinned = send({ type: 'pinned', pinnedSessionIds: ['session-b', 'session-a'] })
  assert.deepEqual(pinned.value.value.pinnedSessionIds, ['session-a'])
})

test('workspace/follow still serves a legacy baseline without environments', () => {
  const send = filterFor(['session-a'], ['ws-a'])
  const frame = send({
    type: 'baseline',
    value: {
      items: [{ workspaceId: 'ws-a', path: '/legacy/a', title: 'Legacy', sessionIds: ['session-a'] }],
      archivedSessionIds: [], pinnedSessionIds: [],
    },
  })
  assert.equal(frame.value.type, 'baseline')
  assert.deepEqual(frame.value.value.items.map((item: any) => item.workspaceId), ['ws-a'])
  assert.deepEqual(frame.value.value.environments, [])
})
