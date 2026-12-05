import { type RemoteAccessConfig } from './config.js';
import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
type PasswordChangeRequest = {
    currentPassword?: unknown;
    newPassword?: unknown;
};
type FullConfigRequest = {
    config?: unknown;
    secrets?: unknown;
};
/** Host RPC surface. It never returns passwords, password hashes, tokens, or credential references. */
export declare class RemoteAccessService extends TypertRemoteService {
    private readonly config;
    private gateway;
    private tunnel;
    constructor(ctx: Context, config: RemoteAccessConfig);
    start(): Promise<void>;
    /** The plugin was disposed: stop managed children now, but let a remount re-adopt them. */
    release(): void;
    stop(): Promise<void>;
    status(): Promise<unknown>;
    saveConfig(request: FullConfigRequest): Promise<unknown>;
    /** Persisted user rows for the users that currently exist (created ones included). */
    private currentUserConfigs;
    private persistUsers;
    /**
     * Ticking "start with DSH" has to take effect on the save that ticks it, not at the next DSH
     * restart. The remount may also have left no child behind, so the tunnel is adopted here and
     * the settings page reads the real state from status().
     */
    private startSavedTunnel;
    secretStatus(): Promise<unknown>;
    /**
     * List the Host's registered projects for the assignment picker. DSH publishes no
     * `workspace/list` Remote endpoint — only the `workspace/follow` stream — so the Host
     * reads its own registry instead of reconstructing the baseline from a stream.
     */
    listWorkspaces(): Promise<unknown>;
    /**
     * Titles for the sessions the assignment picker is about to show. Reading one
     * page at a time keeps the log fold off the settings page's first render.
     */
    sessionTitles(request: {
        sessionIds?: unknown;
    }): Promise<unknown>;
    listWorkspaceGrants(): Promise<unknown>;
    /**
     * Share one project with one or more users. Either the whole project is shared —
     * every session in it, including ones created later — or a session subset the
     * caller picked; a bare session is never assigned on its own.
     */
    assignWorkspace(request: {
        workspaceId?: unknown;
        userIds?: unknown;
        sessionIds?: unknown;
        wholeProject?: unknown;
    }): Promise<unknown>;
    revokeWorkspace(request: {
        workspaceId?: unknown;
        userId?: unknown;
    }): Promise<unknown>;
    discoverNetwork(): Promise<unknown>;
    detectTailscale(): Promise<unknown>;
    startTunnel(): Promise<unknown>;
    restartTunnel(): Promise<unknown>;
    changePassword(request: PasswordChangeRequest): Promise<unknown>;
    revokeAllSessions(): Promise<unknown>;
    listUsers(): Promise<unknown>;
    createUser(request: {
        username?: unknown;
        password?: unknown;
        role?: unknown;
    }): Promise<unknown>;
    private userConfigsAfter;
    setUserPassword(request: {
        userId?: unknown;
        newPassword?: unknown;
    }): Promise<unknown>;
    setUserEnabled(request: {
        userId?: unknown;
        enabled?: unknown;
    }): Promise<unknown>;
    deleteUser(request: {
        userId?: unknown;
    }): Promise<unknown>;
    renameUser(request: {
        userId?: unknown;
        username?: unknown;
    }): Promise<unknown>;
    listSessionOwners(): Promise<unknown>;
    transferOwnership(request: {
        sessionId?: unknown;
        toUserId?: unknown;
    }): Promise<unknown>;
    private createTunnel;
    private credentials;
    private resolveCredential;
    private loadUsers;
    private loadPasswordHash;
}
export {};
//# sourceMappingURL=remote-service.d.ts.map