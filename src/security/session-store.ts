import { createHash, randomBytes } from 'node:crypto'

export interface Session {
  id: string
  csrfToken: string
  expiresAt: number
  /** Authority (host:port) this session was created on. Other entries cannot reuse it. */
  authority: string
  /** Gateway user that owns this entry session. Legacy sessions without one count as admin. */
  userId?: string
}

export class SessionStore {
  private readonly sessions = new Map<string, Session>()
  private readonly maxSessions = 1024

  create(ttlMinutes: number, authority: string, userIdOrNow: string | number = 'admin', now = Date.now()): Session {
    // Backward compatible: callers used to pass `now` as the third argument.
    if (typeof userIdOrNow === 'number') { now = userIdOrNow; userIdOrNow = 'admin' }
    this.clearExpired(now)
    while (this.sessions.size >= this.maxSessions) this.sessions.delete(this.sessions.keys().next().value!)
    const session: Session = { id: randomBytes(32).toString('base64url'), csrfToken: randomBytes(24).toString('base64url'), expiresAt: now + ttlMinutes * 60_000, authority, ...(userIdOrNow ? { userId: userIdOrNow } : {}) }
    this.sessions.set(this.hash(session.id), session)
    return { ...session, userId: session.userId ?? 'admin' }
  }

  list(): Session[] { return [...this.sessions.values()] }
  listByUser(userId: string): Session[] { return this.list().filter((item) => (item.userId ?? 'admin') === userId) }

  get(id: string | undefined, authority: string, now = Date.now()): Session | undefined {
    const session = this.find(id, now)
    return session?.authority === authority ? session : undefined
  }

  /** Session lookup without the entry check, for internal bookkeeping only. */
  find(id: string | undefined, now = Date.now()): Session | undefined {
    if (!id) return undefined
    const session = this.sessions.get(this.hash(id))
    if (!session || session.expiresAt <= now) {
      if (session) this.sessions.delete(this.hash(id))
      return undefined
    }
    return session
  }

  revoke(id: string | undefined): void { if (id) this.sessions.delete(this.hash(id)) }
  revokeByUser(userId: string): string[] {
    const removed: string[] = []
    for (const [key, session] of this.sessions) if ((session.userId ?? 'admin') === userId) { removed.push(session.id); this.sessions.delete(key) }
    return removed
  }
  revokeAll(): void { this.sessions.clear() }
  count(): number { return this.sessions.size }
  clearExpired(now = Date.now()): void {
    for (const [key, session] of this.sessions) if (session.expiresAt <= now) this.sessions.delete(key)
  }

  private hash(id: string): string { return createHash('sha256').update(id).digest('base64url') }
}
