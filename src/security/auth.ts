import type { IncomingMessage, ServerResponse } from 'node:http'
import { hashPassword, verifyPassword } from './password.js'
import { SlidingWindowRateLimiter } from './rate-limit.js'
import { effectiveAuthority, parseCookies, remoteClientIp } from './request-policy.js'
import { SessionStore } from './session-store.js'
import {
  ADMIN_USER_ID, ADMIN_USERNAME, OwnershipStore, SessionOwnerStore, assertUserListValid, toUserMeta, uniqueUserId,
  type UserMeta, type UserRecord,
} from './users.js'

export interface AuthOptions {
  passwordHash?: string
  users?: UserRecord[]
  sessionTtlMinutes: number
  trustedProxies: string[]
}

const COOKIE_NAME = 'dsh_remote_session'

/**
 * Every enabled access mode is its own entry with its own sessions, so a session taken
 * from one entry cannot authenticate another. Cookies ignore the port, so the loopback
 * aliases (`localhost` and `127.0.0.1`) are folded together.
 */
export function normalizeAuthority(authority: string): string {
  return authority.replace(/^localhost(?=:|$)/, '127.0.0.1')
}

export class AuthService {
  private readonly users = new Map<string, UserRecord>()
  private readonly byUsername = new Map<string, string>()
  readonly sessionOwners = new SessionOwnerStore(() => this.adminUser()?.id ?? ADMIN_USER_ID)
  /** Workspaces follow sessions: a creator owns one until its sessions say otherwise. */
  readonly workspaceOwners = new OwnershipStore(() => this.adminUser()?.id ?? ADMIN_USER_ID)
  /** Child session id -> the session it descends from (subagent run or fork). */
  private readonly sessionParents = new Map<string, string>()
  /**
   * Administrator assignments: workspaceId -> userId -> session ids shared with
   * that user. The workspace itself is visible even when no session is checked.
   */
  private readonly workspaceGrants = new Map<string, Map<string, Set<string>>>()
  /**
   * Projects shared as a whole: workspaceId -> userIds. Those users see every
   * session of the project, including ones created after the assignment.
   */
  private readonly wholeProjectGrants = new Map<string, Set<string>>()
  /** Which project a session belongs to, learned from workspace views. */
  private readonly sessionWorkspaces = new Map<string, string>()
  readonly sessions = new SessionStore()
  private readonly ipLimiter = new SlidingWindowRateLimiter()
  private readonly accountLimiter = new SlidingWindowRateLimiter()

  constructor(private readonly options: AuthOptions) {
    if (options.users && options.users.length > 0) this.loadUsers(options.users)
    else if (options.passwordHash) {
      this.users.set(ADMIN_USER_ID, { id: ADMIN_USER_ID, username: ADMIN_USERNAME, passwordHash: options.passwordHash, role: 'admin', enabled: true, createdAt: new Date().toISOString() })
      this.byUsername.set(ADMIN_USERNAME.toLowerCase(), ADMIN_USER_ID)
    }
  }

  private loadUsers(users: readonly UserRecord[]): void {
    assertUserListValid(users)
    this.users.clear()
    this.byUsername.clear()
    for (const user of users) {
      this.users.set(user.id, { ...user })
      this.byUsername.set(user.username.toLowerCase(), user.id)
    }
  }

  get configured(): boolean { return [...this.users.values()].some((user) => !!user.passwordHash) }
  get userCount(): number { return this.users.size }

  /** Session lifetime and trusted proxies can change without invalidating anyone. */
  updateOptions(options: Partial<Pick<AuthOptions, 'sessionTtlMinutes' | 'trustedProxies'>>): void {
    if (options.sessionTtlMinutes !== undefined) this.options.sessionTtlMinutes = options.sessionTtlMinutes
    if (options.trustedProxies !== undefined) this.options.trustedProxies = options.trustedProxies
  }

  /** Hash-free user list, safe to return over RPC. */
  listUsers(): UserMeta[] { return [...this.users.values()].map(toUserMeta) }
  userById(userId: string): UserRecord | undefined { return this.users.get(userId) }
  userByUsername(username: string): UserRecord | undefined {
    const id = this.byUsername.get(String(username).toLowerCase())
    return id === undefined ? undefined : this.users.get(id)
  }
  adminUser(): UserRecord | undefined { return [...this.users.values()].find((user) => user.role === 'admin') }

  /** Replace the user set (used when a remount reconciles persisted config). */
  syncUsers(users: readonly UserRecord[]): string[] {
    const nextById = new Map(users.map((user) => [user.id, user]))
    const removedOrDisabled: string[] = []
    for (const existing of this.users.values()) {
      const next = nextById.get(existing.id)
      if (!next || !next.enabled) removedOrDisabled.push(existing.id)
    }
    this.loadUsers(users)
    const revoked: string[] = []
    for (const id of removedOrDisabled) revoked.push(...this.sessions.revokeByUser(id))
    return revoked
  }

  setPasswordHash(hash: string | undefined): void {
    const admin = this.adminUser()
    if (!admin) {
      if (!hash) return
      this.users.set(ADMIN_USER_ID, { id: ADMIN_USER_ID, username: ADMIN_USERNAME, passwordHash: hash, role: 'admin', enabled: true, createdAt: new Date().toISOString() })
      this.byUsername.set(ADMIN_USERNAME.toLowerCase(), ADMIN_USER_ID)
      return
    }
    admin.passwordHash = hash
    if (!hash) this.users.delete(admin.id)
  }

  async bootstrap(password: string): Promise<void> {
    if (this.users.size > 0) throw new Error('Administrator account is already configured.')
    const hash = await hashPassword(password)
    this.users.set(ADMIN_USER_ID, { id: ADMIN_USER_ID, username: ADMIN_USERNAME, passwordHash: hash, role: 'admin', enabled: true, createdAt: new Date().toISOString() })
    this.byUsername.set(ADMIN_USERNAME.toLowerCase(), ADMIN_USER_ID)
  }

  /** Legacy single-admin change (revokes the admin's sessions). */
  async changePassword(currentPassword: string, nextPassword: string): Promise<string> {
    return this.changeUserPassword(ADMIN_USER_ID, currentPassword, nextPassword)
  }

  async changeUserPassword(userId: string, currentPassword: string, nextPassword: string): Promise<string> {
    const user = this.users.get(userId)
    if (!user || !user.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) throw new Error('Current administrator password is invalid.')
    if (nextPassword.length < 10) throw new Error('New administrator password must be at least 10 characters.')
    const nextHash = await hashPassword(nextPassword)
    user.passwordHash = nextHash
    this.sessions.revokeByUser(userId)
    return nextHash
  }

  async createUser(input: { username: string, password: string, role: 'admin' | 'user' }): Promise<UserMeta> {
    const username = String(input.username ?? '').trim()
    if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(username)) throw new Error('Username must be 1-64 characters of letters, digits, underscore, dot or hyphen.')
    if (this.byUsername.has(username.toLowerCase())) throw new Error('Username already exists.')
    const hash = await hashPassword(input.password ?? '')
    let id = uniqueUserId(username)
    for (let suffix = 2; this.users.has(id); suffix++) id = `${uniqueUserId(username)}-${suffix}`
    const record: UserRecord = { id, username, passwordHash: hash, role: input.role === 'admin' ? 'admin' : 'user', enabled: true, createdAt: new Date().toISOString() }
    this.users.set(id, record)
    this.byUsername.set(username.toLowerCase(), id)
    return toUserMeta(record)
  }

  async renameUser(userId: string, username: string): Promise<UserMeta> {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found.')
    const next = String(username ?? '').trim()
    if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(next)) throw new Error('Username must be 1-64 characters of letters, digits, underscore, dot or hyphen.')
    const holder = this.byUsername.get(next.toLowerCase())
    if (holder !== undefined && holder !== userId) throw new Error('Username already exists.')
    if (user.role === 'admin' && user.id === ADMIN_USER_ID && next.toLowerCase() !== ADMIN_USERNAME && ADMIN_USERNAME !== 'admin') { /* allowed below */ }
    this.byUsername.delete(user.username.toLowerCase())
    user.username = next
    this.byUsername.set(next.toLowerCase(), userId)
    return toUserMeta(user)
  }

  async setUserPasswordByAdmin(userId: string, newPassword: string): Promise<string> {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found.')
    if (newPassword.length < 10) throw new Error('New administrator password must be at least 10 characters.')
    const nextHash = await hashPassword(newPassword)
    user.passwordHash = nextHash
    this.sessions.revokeByUser(userId)
    return nextHash
  }

  setUserEnabled(userId: string, enabled: boolean): UserMeta {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found.')
    if (user.role === 'admin' && !enabled && [...this.users.values()].filter((item) => item.role === 'admin' && item.enabled).length <= 1) {
      throw new Error('At least one enabled administrator is required.')
    }
    user.enabled = enabled
    if (!enabled) this.sessions.revokeByUser(userId)
    return toUserMeta(user)
  }

  deleteUser(userId: string): UserMeta {
    const user = this.users.get(userId)
    if (!user) throw new Error('User not found.')
    if (user.role === 'admin' && [...this.users.values()].filter((item) => item.role === 'admin').length <= 1) {
      throw new Error('At least one administrator user is required.')
    }
    const admin = this.adminUser()
    if (admin && admin.id !== userId) {
      this.sessionOwners.reassign(userId, admin.id)
      this.workspaceOwners.reassign(userId, admin.id)
    }
    for (const [workspaceId, users] of this.workspaceGrants) {
      users.delete(userId)
      if (users.size === 0) this.workspaceGrants.delete(workspaceId)
    }
    for (const [workspaceId, users] of this.wholeProjectGrants) {
      users.delete(userId)
      if (users.size === 0) this.wholeProjectGrants.delete(workspaceId)
    }
    this.sessions.revokeByUser(userId)
    this.byUsername.delete(user.username.toLowerCase())
    this.users.delete(userId)
    return toUserMeta(user)
  }

  /** Whether this user may see the given DSH session. Admins see everything. */
  isSessionVisible(user: Pick<UserRecord, 'id' | 'role'>, sessionId: string): boolean {
    if (user.role === 'admin') return true
    if (this.sessionOwners.explicit(sessionId) === user.id) return true
    return this.hasSessionGrant(user.id, sessionId)
  }

  /**
   * Record that `child` descends from `parent` (a subagent run or a fork). DSH
   * creates those sessions while a turn runs, so nobody registers them as the
   * user's own; without this link a subuser's own subagent transcripts stay
   * invisible and the Client keeps asking for them.
   */
  registerSessionParent(child: string, parent: string): void {
    if (!child || !parent || child === parent) return
    this.sessionParents.set(child, parent)
  }

  /**
   * Whether `user` may see this session, following its lineage. A subagent or forked
   * session belongs to whoever may see the session it descends from.
   */
  isSessionVisibleFor(user: Pick<UserRecord, 'id' | 'role'>, sessionId: string): boolean {
    let current = sessionId
    for (let depth = 0; depth < 8; depth++) {
      if (this.isSessionVisible(user, current)) return true
      const workspaceId = this.sessionWorkspaces.get(current)
      if (workspaceId !== undefined && this.hasWholeProjectGrant(user.id, workspaceId)) return true
      const parent = this.sessionParents.get(current)
      if (parent === undefined) return false
      current = parent
    }
    return false
  }

  /** Record which project a session belongs to, so a whole-project share can cover it. */
  registerSessionWorkspace(sessionId: string, workspaceId: string): void {
    if (!sessionId || !workspaceId) return
    this.sessionWorkspaces.set(sessionId, workspaceId)
  }

  hasWholeProjectGrant(userId: string, workspaceId: string): boolean {
    return this.wholeProjectGrants.get(workspaceId)?.has(userId) === true
  }

  ownerOf(sessionId: string): string | undefined { return this.sessionOwners.get(sessionId) }

  registerSessionOwner(sessionId: string, ownerUserId: string): void {
    if (!this.users.has(ownerUserId)) throw new Error('Owner user not found.')
    this.sessionOwners.set(sessionId, ownerUserId)
  }

  transferOwnership(sessionId: string, toUserId: string): void { this.registerSessionOwner(sessionId, toUserId) }

  listSessionOwners(): Array<{ sessionId: string, ownerUserId: string }> { return this.sessionOwners.list().map((entry) => ({ sessionId: entry.id, ownerUserId: entry.ownerUserId })) }

  /**
   * Whether this user may see a workspace. Admins see everything; a subuser
   * sees a workspace it created, or one that still holds at least one of its
   * own sessions. A workspace whose sessions all belong to someone else is
   * hidden instead of appearing empty.
   */
  isWorkspaceVisible(user: Pick<UserRecord, 'id' | 'role'>, workspaceId: string, sessionIds: readonly string[] = []): boolean {
    if (user.role === 'admin') return true
    if (this.workspaceOwners.explicit(workspaceId) === user.id) return true
    if (this.workspaceGrants.get(workspaceId)?.has(user.id)) return true
    if (this.hasWholeProjectGrant(user.id, workspaceId)) return true
    return sessionIds.some((sessionId) => this.isSessionVisibleFor(user, sessionId))
  }

  /** Whether an administrator shared this session with the user through a project. */
  private hasSessionGrant(userId: string, sessionId: string): boolean {
    for (const users of this.workspaceGrants.values()) {
      const sessions = users.get(userId)
      if (sessions?.has(sessionId)) return true
    }
    return false
  }

  /**
   * Assign a workspace (and the checked subset of its sessions) to one or more
   * users. Re-assigning replaces the previous session subset for those users;
   * users not named in this call keep their existing assignment.
   */
  assignWorkspace(workspaceId: string, userIds: readonly string[], sessionIds: readonly string[], wholeProject = false): void {
    if (!workspaceId) throw new Error('A workspace id is required.')
    const users = userIds.filter((userId, index) => userIds.indexOf(userId) === index)
    if (users.length === 0) throw new Error('Select at least one user.')
    for (const userId of users) if (!this.users.has(userId)) throw new Error(`User not found: ${userId}`)
    const sessions = wholeProject ? [] : sessionIds.filter((sessionId, index) => sessionIds.indexOf(sessionId) === index)
    const existing = this.workspaceGrants.get(workspaceId) ?? new Map<string, Set<string>>()
    for (const userId of users) existing.set(userId, new Set(sessions))
    this.workspaceGrants.set(workspaceId, existing)
    const whole = this.wholeProjectGrants.get(workspaceId) ?? new Set<string>()
    for (const userId of users) {
      if (wholeProject) whole.add(userId)
      else whole.delete(userId)
    }
    if (whole.size > 0) this.wholeProjectGrants.set(workspaceId, whole)
    else this.wholeProjectGrants.delete(workspaceId)
  }

  revokeWorkspace(workspaceId: string, userId?: string): void {
    if (!userId) {
      this.workspaceGrants.delete(workspaceId)
      this.wholeProjectGrants.delete(workspaceId)
      return
    }
    const whole = this.wholeProjectGrants.get(workspaceId)
    whole?.delete(userId)
    if (whole?.size === 0) this.wholeProjectGrants.delete(workspaceId)
    const users = this.workspaceGrants.get(workspaceId)
    if (!users) return
    users.delete(userId)
    if (users.size === 0) this.workspaceGrants.delete(workspaceId)
  }

  listWorkspaceGrants(): Array<{ workspaceId: string, userId: string, sessionIds: string[], wholeProject: boolean }> {
    const out: Array<{ workspaceId: string, userId: string, sessionIds: string[], wholeProject: boolean }> = []
    for (const [workspaceId, users] of this.workspaceGrants) {
      for (const [userId, sessions] of users) out.push({ workspaceId, userId, sessionIds: [...sessions], wholeProject: this.hasWholeProjectGrant(userId, workspaceId) })
    }
    return out
  }

  /** Replace the persisted assignment set (used when a remount reconciles config). */
  syncWorkspaceGrants(grants: readonly { workspaceId: string, userId: string, sessionIds: readonly string[], wholeProject?: boolean }[]): void {
    this.workspaceGrants.clear()
    this.wholeProjectGrants.clear()
    for (const grant of grants) {
      if (!this.users.has(grant.userId)) continue
      const users = this.workspaceGrants.get(grant.workspaceId) ?? new Map<string, Set<string>>()
      users.set(grant.userId, new Set(grant.wholeProject ? [] : grant.sessionIds))
      this.workspaceGrants.set(grant.workspaceId, users)
      if (grant.wholeProject) {
        const whole = this.wholeProjectGrants.get(grant.workspaceId) ?? new Set<string>()
        whole.add(grant.userId)
        this.wholeProjectGrants.set(grant.workspaceId, whole)
      }
    }
  }

  registerWorkspaceOwner(workspaceId: string, ownerUserId: string): void {
    if (!this.users.has(ownerUserId)) throw new Error('Owner user not found.')
    this.workspaceOwners.set(workspaceId, ownerUserId)
  }

  forgetWorkspace(workspaceId: string): void {
    this.workspaceOwners.delete(workspaceId)
    this.workspaceGrants.delete(workspaceId)
  }

  transferWorkspaceOwnership(workspaceId: string, toUserId: string): void { this.registerWorkspaceOwner(workspaceId, toUserId) }

  listWorkspaceOwners(): Array<{ workspaceId: string, ownerUserId: string }> {
    return this.workspaceOwners.list().map((entry) => ({ workspaceId: entry.id, ownerUserId: entry.ownerUserId }))
  }

  /** The entry a request arrived on, or undefined when its Host is not one of them. */
  entryAuthority(req: IncomingMessage): string | undefined {
    const authority = effectiveAuthority(req, this.options.trustedProxies)
    return authority ? normalizeAuthority(authority) : undefined
  }

  async login(username: string, password: string, req: IncomingMessage): Promise<{ ok: boolean; retryAfterSeconds?: number; session?: { id: string; csrfToken: string, userId: string, role: 'admin' | 'user' } }> {
    this.ipLimiter.clearExpired()
    this.accountLimiter.clearExpired()
    const ip = remoteClientIp(req, this.options.trustedProxies)
    const ipState = this.ipLimiter.check(`ip:${ip}`)
    const accountState = this.accountLimiter.check(`account:${String(username).toLowerCase()}`)
    if (!ipState.allowed || !accountState.allowed) return { ok: false, retryAfterSeconds: Math.max(ipState.retryAfterSeconds, accountState.retryAfterSeconds) }
    const authority = this.entryAuthority(req)
    const user = this.userByUsername(String(username))
    if (!user || !user.enabled || !authority || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) return { ok: false }
    this.ipLimiter.reset(`ip:${ip}`)
    this.accountLimiter.reset(`account:${String(username).toLowerCase()}`)
    const session = this.sessions.create(this.options.sessionTtlMinutes, authority, user.id)
    return { ok: true, session: { id: session.id, csrfToken: session.csrfToken, userId: user.id, role: user.role } }
  }

  requireSession(req: IncomingMessage): { id: string; csrfToken: string, userId: string, role: 'admin' | 'user' } | undefined {
    const authority = this.entryAuthority(req)
    if (!authority) return undefined
    const session = this.sessions.get(parseCookies(req.headers.cookie)[COOKIE_NAME], authority)
    if (!session) return undefined
    const userId = session.userId ?? ADMIN_USER_ID
    const user = this.users.get(userId)
    if (!user || !user.enabled) return undefined
    return { id: session.id, csrfToken: session.csrfToken, userId, role: user.role }
  }

  requireCsrf(req: IncomingMessage): boolean {
    const method = req.method?.toUpperCase() ?? 'GET'
    if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true
    const session = this.requireSession(req)
    const header = req.headers['x-csrf-token']
    return !!session && typeof header === 'string' && header === session.csrfToken
  }

  setSessionCookie(res: ServerResponse, sessionId: string, secure: boolean): void {
    const parts = [`${COOKIE_NAME}=${encodeURIComponent(sessionId)}`, 'Path=/', 'HttpOnly', 'SameSite=Strict', `Max-Age=${this.options.sessionTtlMinutes * 60}`]
    if (secure) parts.push('Secure')
    res.setHeader('set-cookie', parts.join('; '))
  }

  clearSessionCookie(res: ServerResponse, secure: boolean): void {
    const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Strict', 'Max-Age=0']
    if (secure) parts.push('Secure')
    res.setHeader('set-cookie', parts.join('; '))
  }

  logout(req: IncomingMessage, res: ServerResponse, secure: boolean): void {
    this.sessions.revoke(parseCookies(req.headers.cookie)[COOKIE_NAME])
    this.clearSessionCookie(res, secure)
  }

  revokeAll(): void { this.sessions.revokeAll() }
  revokeUserSessions(userId: string): string[] { return this.sessions.revokeByUser(userId) }
  passwordRecord(): string | undefined { return this.adminUser()?.passwordHash }
}

export const sessionCookieName = COOKIE_NAME
