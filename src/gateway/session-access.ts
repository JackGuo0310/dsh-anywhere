/**
 * Gateway-side session ownership checks.
 *
 * DSH RPC calls carry the agent session id in JSON bodies (including the
 * ClientConnection envelope `payload.args`) or occasionally in the URL query.
 * The gateway extracts every session id a request mentions, requires the
 * authenticated user to own each of them, and filters list responses so a
 * normal user never sees another user's sessions. Admins bypass both steps.
 */

/** Extract session ids from a URL (query params only). */
export function extractSessionIdsFromUrl(url: URL): Set<string> {
  const out = new Set<string>()
  for (const key of ['sessionId', 'session', 'session_id', 'agentId', 'parentSessionId', 'childSessionId', 'workspaceFileScopeId']) {
    const value = url.searchParams.get(key)
    if (value) out.add(value)
  }
  return out
}

/** Unwrap the Typert ClientConnection envelope if present, else return the body as-is. */
export function clientConnectionArgs(body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null
  const outer = body as Record<string, unknown>
  if (outer.type === 'client-request' && typeof outer.method === 'string' && outer.method.includes('/')) {
    const payload = outer.payload
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      const args = (payload as Record<string, unknown>).args
      return args && typeof args === 'object' && !Array.isArray(args) ? args as Record<string, unknown> : null
    }
  }
  return null
}

const SESSION_KEYS = new Set(['sessionId', 'agentId', 'parentSessionId', 'childSessionId', 'workspaceFileScopeId'])

/** Recursively collect every session-like id in a JSON value. */
export function extractSessionIdsFromJson(value: unknown, out: Set<string> = new Set(), depth = 0): Set<string> {
  if (depth > 8 || value === null || typeof value !== 'object') return out
  if (depth === 0) {
    const args = clientConnectionArgs(value)
    if (args) { extractSessionIdsFromJson(args, out, depth + 1); return out }
  }
  if (Array.isArray(value)) {
    for (const item of value) extractSessionIdsFromJson(item, out, depth + 1)
    return out
  }
  const row = value as Record<string, unknown>
  // Structured address: { kind:'session', sessionId } / { kind:'subagent', parentSessionId, ... }
  const address = row.address
  if (address && typeof address === 'object' && !Array.isArray(address)) {
    const addr = address as Record<string, unknown>
    if (typeof addr.sessionId === 'string') out.add(addr.sessionId)
    if (typeof addr.parentSessionId === 'string') out.add(addr.parentSessionId)
    if (typeof addr.childSessionId === 'string') out.add(addr.childSessionId)
  }
  for (const [key, child] of Object.entries(row)) {
    if (key === 'address') continue
    if (SESSION_KEYS.has(key)) {
      if (typeof child === 'string' && child) out.add(child)
      continue
    }
    extractSessionIdsFromJson(child, out, depth + 1)
  }
  return out
}

/** Merge session ids from both the URL and a parsed JSON body. */
export function extractRequestSessionIds(url: URL, body: unknown): Set<string> {
  const fromUrl = extractSessionIdsFromUrl(url)
  return body === undefined ? fromUrl : new Set([...fromUrl, ...extractSessionIdsFromJson(body)])
}

const REMOVED = Symbol('removed')

/**
 * Recursively filter a parsed upstream JSON response for one user.
 * Objects that carry a non-visible sessionId are dropped; id arrays keep only
 * visible entries. A workspace view is dropped when the user may not see it
 * (no owned session and not its creator) instead of arriving as an empty
 * project in the sidebar. Pass-through for anything without session identity.
 */
export function filterJsonForUser(
  value: unknown,
  isVisible: (sessionId: string) => boolean,
  options: { isWorkspaceVisible?: (workspace: WorkspaceLike) => boolean } = {},
  depth = 0,
): unknown {
  const filtered = filterValue(value, isVisible, options, depth)
  return filtered === REMOVED ? undefined : filtered
}

function filterValue(value: unknown, isVisible: (sessionId: string) => boolean, options: { isWorkspaceVisible?: (workspace: WorkspaceLike) => boolean }, depth: number): unknown {
  if (depth > 10 || value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) {
    const out: unknown[] = []
    for (const item of value) {
      const kept = filterValue(item, isVisible, options, depth + 1)
      if (kept !== REMOVED) out.push(kept)
    }
    return out
  }
  const row = value as Record<string, unknown>
  if (typeof row.sessionId === 'string' && row.sessionId && !isVisible(row.sessionId)) return REMOVED
  if (typeof row.agentId === 'string' && row.agentId && !isVisible(row.agentId)) return REMOVED
  const isWorkspaceView = typeof row.workspaceId === 'string' && Array.isArray(row.sessionIds)
  if (isWorkspaceView && options.isWorkspaceVisible) {
    const sessionIds = (row.sessionIds as unknown[]).filter((id): id is string => typeof id === 'string')
    if (!options.isWorkspaceVisible({ workspaceId: row.workspaceId as string, sessionIds })) return REMOVED
    const filtered = { ...row, sessionIds: sessionIds.filter(isVisible) }
    const out: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(filtered)) {
      if (key === 'sessionIds') { out[key] = child; continue }
      const kept = filterValue(child, isVisible, options, depth + 1)
      if (kept !== REMOVED) out[key] = kept
    }
    return out
  }
  const out: Record<string, unknown> = {}
  let containerIdArrayEmptied = false
  for (const [key, child] of Object.entries(row)) {
    if ((key === 'sessionIds' || key === 'archivedSessionIds') && Array.isArray(child)) {
      const ids = child.filter((item): item is string => typeof item === 'string')
      const kept = ids.filter((id) => isVisible(id))
      if (ids.length > 0 && kept.length === 0 && depth < 10) {
        // A container whose sessions are all someone else's is itself hidden,
        // but only when it actually looks like a workspace row.
        if (typeof row.workspaceId === 'string' || typeof row.path === 'string' || typeof row.title === 'string' || typeof row.name === 'string') {
          containerIdArrayEmptied = true
          break
        }
      }
      out[key] = kept
      continue
    }
    const kept = filterValue(child, isVisible, options, depth + 1)
    if (kept !== REMOVED) out[key] = kept
  }
  return containerIdArrayEmptied ? REMOVED : out
}

/** Parse a JSON request body buffer (returns undefined when absent/unparseable). */
export function tryParseJsonBody(buffer: Buffer | undefined): unknown {
  if (!buffer || buffer.length === 0) return undefined
  try { return JSON.parse(buffer.toString('utf8')) } catch { return undefined }
}

// --- workspace views --------------------------------------------------------

/** The subset of a DSH WorkspaceView the gateway needs for a visibility decision. */
export interface WorkspaceLike {
  workspaceId: string
  sessionIds?: readonly string[]
}

/**
 * Workspace identity lives on `workspaceId`; session ids inside it are filtered
 * the same way everywhere. A workspace that survives but keeps no sessions is
 * a container the user can still open, so it is kept only when the workspace
 * itself is visible (created by the user or holding a visible session).
 */
export function filterWorkspaceView<T extends WorkspaceLike>(view: T, isSessionVisible: (sessionId: string) => boolean): T {
  const sessionIds = Array.isArray(view.sessionIds) ? view.sessionIds.filter((id) => typeof id === 'string' && isSessionVisible(id)) : []
  return { ...view, sessionIds } as T
}

// --- Remote mux filtering ---------------------------------------------------

/** The subset of a DSH 0.4 EnvironmentView needed to keep filtered baselines complete. */
interface EnvironmentLike extends Record<string, unknown> {
  environmentId: string
}

/** One logical stream's known endpoint plus the workspace state seen so far. */
interface MuxStream {
  endpoint: string
  workspaces: Map<string, WorkspaceLike & Record<string, unknown>>
  /** DSH 0.4: the default environment of each delivered workspace, keyed by id. */
  environments: Map<string, EnvironmentLike>
  order: string[]
  archived: string[]
  pinned: string[]
  /** Whether the Client already received this stream's opening baseline. */
  deliveredBaseline: boolean
}

export interface MuxFilterOptions {
  isSessionVisible: (sessionId: string) => boolean
  isWorkspaceVisible: (workspace: WorkspaceLike) => boolean
  /** Report a project's current members, so whole-project shares can cover them. */
  onWorkspaceSessions?: (workspaceId: string, sessionIds: readonly string[]) => void
}

/**
 * Rewrites Host-to-browser Remote mux frames so a subuser never receives a
 * session or workspace it does not own. The workspace feed is re-emitted as a
 * `replace` frame with the complete filtered state, which the protocol allows
 * and which also hides a workspace whose last visible session just moved away
 * (a bare `remove` would resurrect it on the client).
 */
export class MuxFilter {
  private readonly streams = new Map<string, MuxStream>()

  constructor(private readonly options: MuxFilterOptions) {}

  /** Record the endpoint a client `open` message targets. */
  noteClientMessage(parsed: unknown): void {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    const message = parsed as Record<string, unknown>
    if (message.type !== 'open' || typeof message.streamId !== 'string' || typeof message.endpoint !== 'string') return
    this.streams.set(message.streamId, { endpoint: message.endpoint, workspaces: new Map(), environments: new Map(), order: [], archived: [], pinned: [], deliveredBaseline: false })
  }

  /** Forget a finished stream so long-lived connections do not accumulate state. */
  noteStreamEnd(parsed: unknown): void {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
    const message = parsed as Record<string, unknown>
    if ((message.type === 'end' || message.type === 'cancel') && typeof message.streamId === 'string') this.streams.delete(message.streamId)
  }

  /** Filter one Host frame; returns null when the whole frame must be dropped. */
  filterServerMessage(parsed: unknown): unknown | null {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return parsed
    const frame = parsed as Record<string, unknown>
    if (frame.type !== 'item' || typeof frame.streamId !== 'string') return parsed
    const stream = this.streams.get(frame.streamId)
    if (!stream) return parsed
    if (stream.endpoint === 'workspace/follow') {
      const incoming = frame.value && typeof frame.value === 'object' && !Array.isArray(frame.value) ? frame.value as Record<string, unknown> : undefined
      this.applyWorkspaceFrame(stream, frame.value)
      const baseline = this.workspaceBaseline(stream)
      // The Client's snapshot stream accepts `baseline` only as its opening frame and
      // rejects any update before one, so the Host's first baseline must stay a
      // baseline. Every later change is a complete `replace`, which the protocol allows.
      const opening = incoming?.type === 'baseline' && !stream.deliveredBaseline
      if (incoming?.type === 'baseline') stream.deliveredBaseline = true
      return { type: 'item', streamId: frame.streamId, value: opening ? { type: 'baseline', value: baseline } : { type: 'replace', value: baseline } }
    }
    if (stream.endpoint === 'session/control') {
      const value = frame.value
      if (!value || typeof value !== 'object' || Array.isArray(value)) return parsed
      const control = value as Record<string, unknown>
      if (control.type === 'baseline') {
        const baseline = control.value
        if (!baseline || typeof baseline !== 'object' || Array.isArray(baseline)) return parsed
        const projections = (baseline as Record<string, unknown>).projections
        if (!projections || typeof projections !== 'object' || Array.isArray(projections)) return parsed
        const filtered: Record<string, unknown> = {}
        for (const [sessionId, entry] of Object.entries(projections as Record<string, unknown>)) {
          if (this.options.isSessionVisible(sessionId)) filtered[sessionId] = entry
        }
        return { type: 'item', streamId: frame.streamId, value: { type: 'baseline', value: { ...(baseline as Record<string, unknown>), projections: filtered } } }
      }
      if (control.type === 'projection') {
        if (typeof control.sessionId === 'string' && !this.options.isSessionVisible(control.sessionId)) return null
      }
      return parsed
    }
    return parsed
  }

  private applyWorkspaceFrame(stream: MuxStream, value: unknown): void {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return
    const frame = value as Record<string, unknown>
    if (frame.type === 'baseline' || frame.type === 'replace') {
      const baseline = frame.value
      if (!baseline || typeof baseline !== 'object' || Array.isArray(baseline)) return
      const record = baseline as Record<string, unknown>
      stream.workspaces.clear()
      stream.environments.clear()
      stream.order = []
      if (Array.isArray(record.items)) {
        for (const item of record.items) this.upsertWorkspace(stream, item)
      }
      if (Array.isArray(record.environments)) {
        for (const environment of record.environments) this.upsertEnvironment(stream, environment)
      }
      stream.archived = Array.isArray(record.archivedSessionIds) ? record.archivedSessionIds.filter((id): id is string => typeof id === 'string') : []
      stream.pinned = Array.isArray(record.pinnedSessionIds) ? record.pinnedSessionIds.filter((id): id is string => typeof id === 'string') : []
      return
    }
    if (frame.type === 'upsert') {
      this.upsertEnvironment(stream, frame.defaultEnv)
      this.upsertWorkspace(stream, frame.workspace)
      return
    }
    if (frame.type === 'remove' && typeof frame.workspaceId === 'string') {
      const removed = stream.workspaces.get(frame.workspaceId)
      const environmentId = removed?.defaultEnvironmentId
      if (typeof environmentId === 'string') stream.environments.delete(environmentId)
      stream.workspaces.delete(frame.workspaceId)
      stream.order = stream.order.filter((id) => id !== frame.workspaceId)
      return
    }
    if (frame.type === 'environment') {
      this.upsertEnvironment(stream, frame.environment)
      return
    }
    if (frame.type === 'environmentRemoved' && typeof frame.environmentId === 'string') {
      stream.environments.delete(frame.environmentId)
      return
    }
    if (frame.type === 'order' && Array.isArray(frame.workspaceIds)) {
      stream.order = frame.workspaceIds.filter((id): id is string => typeof id === 'string')
      return
    }
    if (frame.type === 'archived' && Array.isArray(frame.archivedSessionIds)) {
      stream.archived = frame.archivedSessionIds.filter((id): id is string => typeof id === 'string')
      return
    }
    if (frame.type === 'pinned' && Array.isArray(frame.pinnedSessionIds)) {
      stream.pinned = frame.pinnedSessionIds.filter((id): id is string => typeof id === 'string')
    }
  }

  private upsertEnvironment(stream: MuxStream, value: unknown): void {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return
    const environment = value as Record<string, unknown>
    if (typeof environment.environmentId !== 'string' || !environment.environmentId) return
    stream.environments.set(environment.environmentId, { ...environment, environmentId: environment.environmentId })
  }

  private upsertWorkspace(stream: MuxStream, value: unknown): void {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return
    const view = value as Record<string, unknown>
    if (typeof view.workspaceId !== 'string' || !view.workspaceId) return
    const sessionIds = Array.isArray(view.sessionIds) ? view.sessionIds.filter((id): id is string => typeof id === 'string') : []
    stream.workspaces.set(view.workspaceId, { ...view, workspaceId: view.workspaceId, sessionIds } as WorkspaceLike & Record<string, unknown>)
    if (!stream.order.includes(view.workspaceId)) stream.order.push(view.workspaceId)
    this.options.onWorkspaceSessions?.(view.workspaceId, sessionIds)
  }

  private workspaceBaseline(stream: MuxStream): Record<string, unknown> {
    // A DSH 0.4 workspace owns a default environment. The browser's complete
    // baseline pairs every visible workspace with that environment, so withhold
    // a workspace whose environment has not arrived (or was just removed) until
    // both are present again. Legacy hosts without environments keep working.
    const visible = [...stream.workspaces.values()].filter((workspace) => this.options.isWorkspaceVisible(workspace)
      && (typeof workspace.defaultEnvironmentId !== 'string' || stream.environments.has(workspace.defaultEnvironmentId)))
    const visibleIds = new Set(visible.map((workspace) => workspace.workspaceId))
    const ordered = [...stream.order.filter((id) => visibleIds.has(id)), ...visible.map((workspace) => workspace.workspaceId).filter((id) => !stream.order.includes(id))]
    const byId = new Map(visible.map((workspace) => [workspace.workspaceId, workspace]))
    const items = ordered.flatMap((id) => { const workspace = byId.get(id); return workspace ? [filterWorkspaceView(workspace, this.options.isSessionVisible)] : [] })
    const environments = items.flatMap((workspace) => {
      const environmentId = workspace.defaultEnvironmentId
      if (typeof environmentId !== 'string') return []
      const environment = stream.environments.get(environmentId)
      return environment ? [environment] : []
    })
    return {
      items,
      environments,
      archivedSessionIds: stream.archived.filter((id) => this.options.isSessionVisible(id)),
      pinnedSessionIds: stream.pinned.filter((id) => this.options.isSessionVisible(id)),
    }
  }
}

/** Session ids a client mux message mentions (for the open-time ownership check). */
export function muxMessageSessionIds(parsed: unknown): Set<string> {
  return extractSessionIdsFromJson(parsed)
}
