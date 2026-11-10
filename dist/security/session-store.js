import { createHash, randomBytes } from 'node:crypto';
export class SessionStore {
    sessions = new Map();
    maxSessions = 1024;
    create(ttlMinutes, authority, userIdOrNow = 'admin', now = Date.now()) {
        // Backward compatible: callers used to pass `now` as the third argument.
        if (typeof userIdOrNow === 'number') {
            now = userIdOrNow;
            userIdOrNow = 'admin';
        }
        this.clearExpired(now);
        while (this.sessions.size >= this.maxSessions)
            this.sessions.delete(this.sessions.keys().next().value);
        const session = { id: randomBytes(32).toString('base64url'), csrfToken: randomBytes(24).toString('base64url'), expiresAt: now + ttlMinutes * 60_000, authority, ...(userIdOrNow ? { userId: userIdOrNow } : {}) };
        this.sessions.set(this.hash(session.id), session);
        return { ...session, userId: session.userId ?? 'admin' };
    }
    list() { return [...this.sessions.values()]; }
    listByUser(userId) { return this.list().filter((item) => (item.userId ?? 'admin') === userId); }
    get(id, authority, now = Date.now()) {
        const session = this.find(id, now);
        return session?.authority === authority ? session : undefined;
    }
    /** Session lookup without the entry check, for internal bookkeeping only. */
    find(id, now = Date.now()) {
        if (!id)
            return undefined;
        const session = this.sessions.get(this.hash(id));
        if (!session || session.expiresAt <= now) {
            if (session)
                this.sessions.delete(this.hash(id));
            return undefined;
        }
        return session;
    }
    revoke(id) { if (id)
        this.sessions.delete(this.hash(id)); }
    revokeByUser(userId) {
        const removed = [];
        for (const [key, session] of this.sessions)
            if ((session.userId ?? 'admin') === userId) {
                removed.push(session.id);
                this.sessions.delete(key);
            }
        return removed;
    }
    revokeAll() { this.sessions.clear(); }
    count() { return this.sessions.size; }
    clearExpired(now = Date.now()) {
        for (const [key, session] of this.sessions)
            if (session.expiresAt <= now)
                this.sessions.delete(key);
    }
    hash(id) { return createHash('sha256').update(id).digest('base64url'); }
}
//# sourceMappingURL=session-store.js.map