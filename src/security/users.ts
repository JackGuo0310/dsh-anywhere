/**
 * Multi-user records shared by the gateway and the host RPC surface.
 *
 * Metadata (role, enabled, createdAt) is stored in plugin config and persisted
 * through configEditor. Password material is never stored here — only scrypt
 * hashes resolved from the credentials service via `passwordSecretRef`, mirroring
 * the existing single-admin `adminPasswordSecretRef` pattern.
 */

export type UserRole = 'admin' | 'user'

export interface UserRecord {
  id: string
  username: string
  passwordHash?: string
  role: UserRole
  enabled: boolean
  createdAt: string
}

/** Hash-free view safe to return over RPC or render in the settings page. */
export interface UserMeta {
  id: string
  username: string
  role: UserRole
  enabled: boolean
  createdAt: string
}

export const ADMIN_USER_ID = 'admin'
export const ADMIN_USERNAME = 'admin'

export function toUserMeta(record: UserRecord): UserMeta {
  return { id: record.id, username: record.username, role: record.role, enabled: record.enabled, createdAt: record.createdAt }
}

export function validateUsername(username: string): void {
  if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{1,64}$/.test(username)) {
    throw new Error('Username must be 1-64 characters of letters, digits, underscore, dot or hyphen.')
  }
  if (username.toLowerCase() === 'admin' && username !== 'admin') {
    throw new Error('The admin username is reserved.')
  }
}

export function validateUserId(id: string): void {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new Error('Invalid user id.')
}

export function uniqueUserId(username: string): string {
  const base = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'user'
  return base.slice(0, 128)
}

/** Derive a credentials reference for one user's password hash. */
export function secretRefForUser(userId: string): string {
  return `DSH_REMOTE_USER_${userId.toUpperCase().replace(/[^A-Z0-9_]/g, '_')}_HASH`
}

export function assertUserListValid(users: readonly { id: string, username: string, role: UserRole, enabled: boolean }[]): void {
  const seenId = new Set<string>()
  const seenName = new Set<string>()
  for (const user of users) {
    validateUserId(user.id)
    validateUsername(user.username)
    if (seenId.has(user.id)) throw new Error(`Duplicate user id: ${user.id}`)
    seenId.add(user.id)
    const normalized = user.username.toLowerCase()
    if (seenName.has(normalized)) throw new Error(`Duplicate username: ${user.username}`)
    seenName.add(normalized)
  }
  if (users.length > 0 && !users.some((user) => user.role === 'admin')) {
    throw new Error('At least one administrator user is required.')
  }
}

export function adminUserOf(users: readonly UserRecord[]): UserRecord | undefined {
  return users.find((user) => user.role === 'admin')
}

/** In-memory DSH-session ownership: unknown session ids default to the first admin. */
export class SessionOwnerStore {
  private readonly owners = new Map<string, string>()

  constructor(private readonly defaultOwner: () => string | undefined = () => ADMIN_USER_ID) {}

  get(sessionId: string): string | undefined {
    return this.owners.get(sessionId) ?? this.defaultOwner()
  }

  /** Explicit owner only; undefined means "not yet assigned" (admin by default). */
  explicit(sessionId: string): string | undefined { return this.owners.get(sessionId) }

  set(sessionId: string, ownerUserId: string): void {
    if (!sessionId) throw new Error('A session id is required.')
    if (!ownerUserId) throw new Error('An owner user id is required.')
    this.owners.set(sessionId, ownerUserId)
  }

  transfer(sessionId: string, toUserId: string): void { this.set(sessionId, toUserId) }

  reassign(fromUserId: string, toUserId: string): void {
    for (const [sessionId, owner] of this.owners) if (owner === fromUserId) this.owners.set(sessionId, toUserId)
  }

  delete(sessionId: string): void { this.owners.delete(sessionId) }

  list(): Array<{ sessionId: string, ownerUserId: string }> {
    return [...this.owners.entries()].map(([sessionId, ownerUserId]) => ({ sessionId, ownerUserId }))
  }

  clear(): void { this.owners.clear() }
  count(): number { return this.owners.size }
}
