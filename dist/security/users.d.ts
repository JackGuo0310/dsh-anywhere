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
/** In-memory DSH-session ownership: unknown session ids default to the first admin. */
export declare class SessionOwnerStore {
    private readonly defaultOwner;
    private readonly owners;
    constructor(defaultOwner?: () => string | undefined);
    get(sessionId: string): string | undefined;
    /** Explicit owner only; undefined means "not yet assigned" (admin by default). */
    explicit(sessionId: string): string | undefined;
    set(sessionId: string, ownerUserId: string): void;
    transfer(sessionId: string, toUserId: string): void;
    reassign(fromUserId: string, toUserId: string): void;
    delete(sessionId: string): void;
    list(): Array<{
        sessionId: string;
        ownerUserId: string;
    }>;
    clear(): void;
    count(): number;
}
//# sourceMappingURL=users.d.ts.map