export interface Session {
    id: string;
    csrfToken: string;
    expiresAt: number;
    /** Authority (host:port) this session was created on. Other entries cannot reuse it. */
    authority: string;
    /** Gateway user that owns this entry session. Legacy sessions without one count as admin. */
    userId?: string;
}
export declare class SessionStore {
    private readonly sessions;
    private readonly maxSessions;
    create(ttlMinutes: number, authority: string, userIdOrNow?: string | number, now?: number): Session;
    list(): Session[];
    listByUser(userId: string): Session[];
    get(id: string | undefined, authority: string, now?: number): Session | undefined;
    /** Session lookup without the entry check, for internal bookkeeping only. */
    find(id: string | undefined, now?: number): Session | undefined;
    revoke(id: string | undefined): void;
    revokeByUser(userId: string): string[];
    revokeAll(): void;
    count(): number;
    clearExpired(now?: number): void;
    private hash;
}
//# sourceMappingURL=session-store.d.ts.map