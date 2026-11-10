/**
 * Multi-user records shared by the gateway and the host RPC surface.
 *
 * Metadata (role, enabled, createdAt) is stored in plugin config and persisted
 * through configEditor. Password material is never stored here — only scrypt
 * hashes resolved from the credentials service via `passwordSecretRef`, mirroring
 * the existing single-admin `adminPasswordSecretRef` pattern.
 */
export const ADMIN_USER_ID = 'admin';
export const ADMIN_USERNAME = 'admin';
export function toUserMeta(record) {
    return { id: record.id, username: record.username, role: record.role, enabled: record.enabled, createdAt: record.createdAt };
}
export function validateUsername(username) {
    if (typeof username !== 'string' || !/^[a-zA-Z0-9_.-]{1,64}$/.test(username)) {
        throw new Error('Username must be 1-64 characters of letters, digits, underscore, dot or hyphen.');
    }
    if (username.toLowerCase() === 'admin' && username !== 'admin') {
        throw new Error('The admin username is reserved.');
    }
}
export function validateUserId(id) {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id))
        throw new Error('Invalid user id.');
}
export function uniqueUserId(username) {
    const base = username.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'user';
    return base.slice(0, 128);
}
/** Derive a credentials reference for one user's password hash. */
export function secretRefForUser(userId) {
    return `DSH_REMOTE_USER_${userId.toUpperCase().replace(/[^A-Z0-9_]/g, '_')}_HASH`;
}
export function assertUserListValid(users) {
    const seenId = new Set();
    const seenName = new Set();
    for (const user of users) {
        validateUserId(user.id);
        validateUsername(user.username);
        if (seenId.has(user.id))
            throw new Error(`Duplicate user id: ${user.id}`);
        seenId.add(user.id);
        const normalized = user.username.toLowerCase();
        if (seenName.has(normalized))
            throw new Error(`Duplicate username: ${user.username}`);
        seenName.add(normalized);
    }
    if (users.length > 0 && !users.some((user) => user.role === 'admin')) {
        throw new Error('At least one administrator user is required.');
    }
}
export function adminUserOf(users) {
    return users.find((user) => user.role === 'admin');
}
/** In-memory DSH-session ownership: unknown session ids default to the first admin. */
export class SessionOwnerStore {
    defaultOwner;
    owners = new Map();
    constructor(defaultOwner = () => ADMIN_USER_ID) {
        this.defaultOwner = defaultOwner;
    }
    get(sessionId) {
        return this.owners.get(sessionId) ?? this.defaultOwner();
    }
    /** Explicit owner only; undefined means "not yet assigned" (admin by default). */
    explicit(sessionId) { return this.owners.get(sessionId); }
    set(sessionId, ownerUserId) {
        if (!sessionId)
            throw new Error('A session id is required.');
        if (!ownerUserId)
            throw new Error('An owner user id is required.');
        this.owners.set(sessionId, ownerUserId);
    }
    transfer(sessionId, toUserId) { this.set(sessionId, toUserId); }
    reassign(fromUserId, toUserId) {
        for (const [sessionId, owner] of this.owners)
            if (owner === fromUserId)
                this.owners.set(sessionId, toUserId);
    }
    delete(sessionId) { this.owners.delete(sessionId); }
    list() {
        return [...this.owners.entries()].map(([sessionId, ownerUserId]) => ({ sessionId, ownerUserId }));
    }
    clear() { this.owners.clear(); }
    count() { return this.owners.size; }
}
//# sourceMappingURL=users.js.map