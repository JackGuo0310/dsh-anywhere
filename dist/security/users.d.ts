/**
 * Multi-user records shared by the gateway and the host RPC surface.
 *
 * Metadata (role, enabled, createdAt) is stored in plugin config and persisted
 * through configEditor. Password material is never stored here — only scrypt
 * hashes resolved from the credentials service via `passwordSecretRef`, mirroring
 * the existing single-admin `adminPasswordSecretRef` pattern.
 */
export type UserRole = 'admin' | 'user';
export interface UserRecord {
    id: string;
    username: string;
    passwordHash?: string;
    role: UserRole;
    enabled: boolean;
    createdAt: string;
}
/** Hash-free view safe to return over RPC or render in the settings page. */
export interface UserMeta {
    id: string;
    username: string;
    role: UserRole;
    enabled: boolean;
    createdAt: string;
}
export declare const ADMIN_USER_ID = "admin";
export declare const ADMIN_USERNAME = "admin";
export declare function toUserMeta(record: UserRecord): UserMeta;
export declare function validateUsername(username: string): void;
export declare function validateUserId(id: string): void;
export declare function uniqueUserId(username: string): string;
/** Derive a credentials reference for one user's password hash. */
export declare function secretRefForUser(userId: string): string;
export declare function assertUserListValid(users: readonly {
    id: string;
    username: string;
    role: UserRole;
    enabled: boolean;
}[]): void;
export declare function adminUserOf(users: readonly UserRecord[]): UserRecord | undefined;
/**
 * In-memory ownership map: a session or workspace id to the gateway user that
 * created it. Unknown ids default to the first administrator, so sessions and
 * workspaces that existed before this release stay visible to administrators
 * only instead of leaking to every user.
 */
export declare class OwnershipStore {
    private readonly defaultOwner;
    private readonly owners;
    constructor(defaultOwner?: () => string | undefined);
    get(id: string): string | undefined;
    /** Explicit owner only; undefined means "not yet assigned" (admin by default). */
    explicit(id: string): string | undefined;
    set(id: string, ownerUserId: string): void;
    transfer(id: string, toUserId: string): void;
    reassign(fromUserId: string, toUserId: string): void;
    delete(id: string): void;
    list(): Array<{
        id: string;
        ownerUserId: string;
    }>;
    clear(): void;
    count(): number;
}
/** Backwards-compatible alias for the session-specific name. */
export { OwnershipStore as SessionOwnerStore };
//# sourceMappingURL=users.d.ts.map