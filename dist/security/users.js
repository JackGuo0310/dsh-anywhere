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
/**
 * In-memory ownership map: a session or workspace id to the gateway user that
 * created it. Unknown ids default to the first administrator, so sessions and
 * workspaces that existed before this release stay visible to administrators
 * only instead of leaking to every user.
 */
export class OwnershipStore {
    defaultOwner;
    owners = new Map();
    constructor(defaultOwner = () => ADMIN_USER_ID) {
        this.defaultOwner = defaultOwner;
    }
    get(id) {
        return this.owners.get(id) ?? this.defaultOwner();
    }
    /** Explicit owner only; undefined means "not yet assigned" (admin by default). */
    explicit(id) { return this.owners.get(id); }
    set(id, ownerUserId) {
        if (!id)
            throw new Error('A resource id is required.');
        if (!ownerUserId)
            throw new Error('An owner user id is required.');
        this.owners.set(id, ownerUserId);
    }
    transfer(id, toUserId) { this.set(id, toUserId); }
    reassign(fromUserId, toUserId) {
        for (const [id, owner] of this.owners)
            if (owner === fromUserId)
                this.owners.set(id, toUserId);
    }
    delete(id) { this.owners.delete(id); }
    list() {
        return [...this.owners.entries()].map(([id, ownerUserId]) => ({ id, ownerUserId }));
    }
    clear() { this.owners.clear(); }
    count() { return this.owners.size; }
}
/** Backwards-compatible alias for the session-specific name. */
export { OwnershipStore as SessionOwnerStore };
//# sourceMappingURL=users.js.map