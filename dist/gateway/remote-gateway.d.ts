import { type RemoteAccessConfig } from '../config.js';
import type { UserMeta, UserRecord } from '../security/users.js';
import type { WorkspaceGrantConfig } from '../config.js';
/** One administrator assignment of a project (and a session subset) to a user. */
export type WorkspaceGrant = WorkspaceGrantConfig;
export declare class RemoteGateway {
    private config;
    private authenticatedUrl?;
    private readonly log?;
    /** One server per bound address; a config change only touches the addresses that changed. */
    private readonly servers;
    private readonly sockets;
    /** Sockets per bound address, so releasing one listener never touches another's traffic. */
    private readonly addressSockets;
    private readonly auth;
    private allowedAuthorities;
    private boundAddresses;
    private publicAuthority;
    private readonly upstreamSessions;
    private readonly pendingUpstreamSessions;
    private readonly sessionGenerations;
    /** Live upgraded sockets per gateway user, so an access change can force a fresh baseline. */
    private readonly userSockets;
    private authEpoch;
    constructor(config: RemoteAccessConfig, passwordHash?: string, authenticatedUrl?: (() => string) | undefined, users?: UserRecord[], grants?: WorkspaceGrant[], log?: ((message: string) => void) | undefined);
    start(): Promise<void>;
    /**
     * Adopt a new configuration without dropping unrelated connections. Existing listeners and
     * their live sockets stay up; only added addresses bind and only removed ones close. Sessions
     * survive, so saving settings does not log every browser out.
     */
    reconfigure(config: RemoteAccessConfig, passwordHash?: string, authenticatedUrl?: () => string, users?: UserRecord[], grants?: WorkspaceGrant[]): Promise<void>;
    /** Bind newly enabled addresses and release disabled ones, leaving everything else untouched. */
    private syncListeners;
    private release;
    private listen;
    stop(): Promise<void>;
    bootstrapAdmin(password: string): Promise<string>;
    changeAdminPassword(currentPassword: string, nextPassword: string): Promise<string>;
    passwordRecord(): string | undefined;
    listUsers(): UserMeta[];
    userById(userId: string): UserRecord | undefined;
    createUser(input: {
        username: string;
        password: string;
        role: 'admin' | 'user';
    }): Promise<UserMeta>;
    changeUserPasswordByAdmin(userId: string, newPassword: string): Promise<string>;
    renameUser(userId: string, username: string): Promise<UserMeta>;
    setUserEnabled(userId: string, enabled: boolean): UserMeta;
    deleteUser(userId: string): UserMeta;
    listSessionOwners(): Array<{
        sessionId: string;
        ownerUserId: string;
    }>;
    listWorkspaceOwners(): Array<{
        workspaceId: string;
        ownerUserId: string;
    }>;
    transferOwnership(sessionId: string, toUserId: string): void;
    transferWorkspaceOwnership(workspaceId: string, toUserId: string): void;
    listWorkspaceGrants(): Array<{
        workspaceId: string;
        userId: string;
        sessionIds: string[];
    }>;
    assignWorkspace(workspaceId: string, userIds: readonly string[], sessionIds: readonly string[], wholeProject?: boolean): void;
    revokeWorkspace(workspaceId: string, userId?: string): void;
    /** Force a user's Remote mux streams to reconnect (used after access changes). */
    closeUserSockets(userId: string): void;
    isSessionVisible(user: {
        id: string;
        role: 'admin' | 'user';
    }, sessionId: string): boolean;
    /** Revoke one user's gateway sessions (every entry) and drop their upstream cookies. */
    revokeUserSessions(userId: string): void;
    private clearUpstreamForUser;
    revokeAllSessions(): void;
    /** Addresses this gateway actually bound, for the settings page. */
    boundAuthorities(): string[];
    /** Raw bound addresses, so the settings page can show which mode covers which address. */
    listenAddresses(): string[];
    /** Drop cached upstream cookies whose gateway session is gone or expired. */
    private pruneUpstreamSessions;
    private privateCookie;
    private writeSecurity;
    /** Chrome honours COOP only on HTTPS or a loopback origin; elsewhere it just warns. */
    private trustworthyOrigin;
    private json;
    private showLogin;
    private loginRedirect;
    private readJson;
    private handle;
    /**
     * Remember which session descends from which. DSH starts subagent and fork
     * sessions while a turn runs, so the user who started the turn never appears as
     * their owner; only the lineage says whose they are.
     */
    private harvestSessionFacts;
    /** Read a request body with the same limit as the proxy, for inspection. */
    private readBody;
    private handleUpgrade;
}
//# sourceMappingURL=remote-gateway.d.ts.map