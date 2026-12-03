import type { IncomingMessage, ServerResponse } from 'node:http';
import { SessionStore } from './session-store.js';
import { OwnershipStore, type UserMeta, type UserRecord } from './users.js';
export interface AuthOptions {
    passwordHash?: string;
    users?: UserRecord[];
    sessionTtlMinutes: number;
    trustedProxies: string[];
}
/**
 * Every enabled access mode is its own entry with its own sessions, so a session taken
 * from one entry cannot authenticate another. Cookies ignore the port, so the loopback
 * aliases (`localhost` and `127.0.0.1`) are folded together.
 */
export declare function normalizeAuthority(authority: string): string;
export declare class AuthService {
    private readonly options;
    private readonly users;
    private readonly byUsername;
    readonly sessionOwners: OwnershipStore;
    /** Workspaces follow sessions: a creator owns one until its sessions say otherwise. */
    readonly workspaceOwners: OwnershipStore;
    /** Child session id -> the session it descends from (subagent run or fork). */
    private readonly sessionParents;
    /**
     * Administrator assignments: workspaceId -> userId -> session ids shared with
     * that user. The workspace itself is visible even when no session is checked.
     */
    private readonly workspaceGrants;
    readonly sessions: SessionStore;
    private readonly ipLimiter;
    private readonly accountLimiter;
    constructor(options: AuthOptions);
    private loadUsers;
    get configured(): boolean;
    get userCount(): number;
    /** Session lifetime and trusted proxies can change without invalidating anyone. */
    updateOptions(options: Partial<Pick<AuthOptions, 'sessionTtlMinutes' | 'trustedProxies'>>): void;
    /** Hash-free user list, safe to return over RPC. */
    listUsers(): UserMeta[];
    userById(userId: string): UserRecord | undefined;
    userByUsername(username: string): UserRecord | undefined;
    adminUser(): UserRecord | undefined;
    /** Replace the user set (used when a remount reconciles persisted config). */
    syncUsers(users: readonly UserRecord[]): string[];
    setPasswordHash(hash: string | undefined): void;
    bootstrap(password: string): Promise<void>;
    /** Legacy single-admin change (revokes the admin's sessions). */
    changePassword(currentPassword: string, nextPassword: string): Promise<string>;
    changeUserPassword(userId: string, currentPassword: string, nextPassword: string): Promise<string>;
    createUser(input: {
        username: string;
        password: string;
        role: 'admin' | 'user';
    }): Promise<UserMeta>;
    renameUser(userId: string, username: string): Promise<UserMeta>;
    setUserPasswordByAdmin(userId: string, newPassword: string): Promise<string>;
    setUserEnabled(userId: string, enabled: boolean): UserMeta;
    deleteUser(userId: string): UserMeta;
    /** Whether this user may see the given DSH session. Admins see everything. */
    isSessionVisible(user: Pick<UserRecord, 'id' | 'role'>, sessionId: string): boolean;
    /**
     * Record that `child` descends from `parent` (a subagent run or a fork). DSH
     * creates those sessions while a turn runs, so nobody registers them as the
     * user's own; without this link a subuser's own subagent transcripts stay
     * invisible and the Client keeps asking for them.
     */
    registerSessionParent(child: string, parent: string): void;
    /**
     * Whether `user` may see this session, following its lineage. A subagent or forked
     * session belongs to whoever may see the session it descends from.
     */
    isSessionVisibleFor(user: Pick<UserRecord, 'id' | 'role'>, sessionId: string): boolean;
    ownerOf(sessionId: string): string | undefined;
    registerSessionOwner(sessionId: string, ownerUserId: string): void;
    transferOwnership(sessionId: string, toUserId: string): void;
    listSessionOwners(): Array<{
        sessionId: string;
        ownerUserId: string;
    }>;
    /**
     * Whether this user may see a workspace. Admins see everything; a subuser
     * sees a workspace it created, or one that still holds at least one of its
     * own sessions. A workspace whose sessions all belong to someone else is
     * hidden instead of appearing empty.
     */
    isWorkspaceVisible(user: Pick<UserRecord, 'id' | 'role'>, workspaceId: string, sessionIds?: readonly string[]): boolean;
    /** Whether an administrator shared this session with the user through a project. */
    private hasSessionGrant;
    /**
     * Assign a workspace (and the checked subset of its sessions) to one or more
     * users. Re-assigning replaces the previous session subset for those users;
     * users not named in this call keep their existing assignment.
     */
    assignWorkspace(workspaceId: string, userIds: readonly string[], sessionIds: readonly string[]): void;
    revokeWorkspace(workspaceId: string, userId?: string): void;
    listWorkspaceGrants(): Array<{
        workspaceId: string;
        userId: string;
        sessionIds: string[];
    }>;
    /** Replace the persisted assignment set (used when a remount reconciles config). */
    syncWorkspaceGrants(grants: readonly {
        workspaceId: string;
        userId: string;
        sessionIds: readonly string[];
    }[]): void;
    registerWorkspaceOwner(workspaceId: string, ownerUserId: string): void;
    forgetWorkspace(workspaceId: string): void;
    transferWorkspaceOwnership(workspaceId: string, toUserId: string): void;
    listWorkspaceOwners(): Array<{
        workspaceId: string;
        ownerUserId: string;
    }>;
    /** The entry a request arrived on, or undefined when its Host is not one of them. */
    entryAuthority(req: IncomingMessage): string | undefined;
    login(username: string, password: string, req: IncomingMessage): Promise<{
        ok: boolean;
        retryAfterSeconds?: number;
        session?: {
            id: string;
            csrfToken: string;
            userId: string;
            role: 'admin' | 'user';
        };
    }>;
    requireSession(req: IncomingMessage): {
        id: string;
        csrfToken: string;
        userId: string;
        role: 'admin' | 'user';
    } | undefined;
    requireCsrf(req: IncomingMessage): boolean;
    setSessionCookie(res: ServerResponse, sessionId: string, secure: boolean): void;
    clearSessionCookie(res: ServerResponse, secure: boolean): void;
    logout(req: IncomingMessage, res: ServerResponse, secure: boolean): void;
    revokeAll(): void;
    revokeUserSessions(userId: string): string[];
    passwordRecord(): string | undefined;
}
export declare const sessionCookieName = "dsh_remote_session";
//# sourceMappingURL=auth.d.ts.map