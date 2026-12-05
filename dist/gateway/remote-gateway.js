import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { URL } from 'node:url';
import { resolveBindAddresses } from '../config.js';
import { AuthService, normalizeAuthority } from '../security/auth.js';
import { MuxFilter, extractRequestSessionIds, extractSessionIdsFromJson, extractSessionIdsFromUrl, filterJsonForUser, tryParseJsonBody } from './session-access.js';
import { effectiveAuthority, hostAllowed, originAllowed, proxyWriteAllowed, websocketOriginAllowed } from '../security/request-policy.js';
import { loginPage } from './login-page.js';
import { proxyHttp, bridgeWebSocket } from './proxy.js';
import { upstreamCookie } from './upstream-auth.js';
const SECURITY_HEADERS = {
    'x-content-type-options': 'nosniff',
    'x-frame-options': 'DENY',
    'referrer-policy': 'no-referrer',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    'cross-origin-resource-policy': 'same-origin',
    'cache-control': 'no-store'
};
// Browsers ignore Cross-Origin-Opener-Policy on an untrustworthy origin and log a
// console warning for it, so send it only where it can actually take effect.
const COOP_HEADER = 'cross-origin-opener-policy';
/**
 * Directives that make a browser drop this entry's client-side state when the
 * account changes. Cookies stay: the login response's own Set-Cookie must survive.
 */
const CLEAR_SITE_DATA = '"storage", "cache"';
const favicon = readFileSync(new URL('../../icon.svg', import.meta.url));
const loginScript = loginPage.match(/<script>([\s\S]*?)<\/script>/)?.[1];
if (!loginScript)
    throw new Error('Gateway login script is missing.');
const loginScriptHash = createHash('sha256').update(loginScript).digest('base64');
// `connect-src 'self'` keeps the login fetch working; without it the default-src
// 'none' fallback blocks the request before it ever reaches the gateway.
// Cloudflare injects its Web Analytics beacon into proxied HTML, so the login page must
// allow that one static host for scripts and its reporting endpoint, or a reverse-proxied
// deployment logs a CSP violation for every page load.
const loginCsp = [
    `default-src 'none'`,
    `script-src 'sha256-${loginScriptHash}' https://static.cloudflareinsights.com`,
    `style-src 'unsafe-inline'`,
    `connect-src 'self' https://cloudflareinsights.com`,
    `form-action 'self'`,
    `base-uri 'none'`,
    `frame-ancestors 'none'`
].join('; ');
function htmlNavigation(req) {
    return req.method === 'GET' && typeof req.headers.accept === 'string' && req.headers.accept.split(',').some((type) => type.trim().startsWith('text/html'));
}
/** A bound address answers under its literal form and, for loopback, under `localhost`. */
function authorityAliases(address, port) {
    const authority = `${address.includes(':') ? `[${address}]` : address}:${port}`.toLowerCase();
    return address === '127.0.0.1' ? [authority, `localhost:${port}`] : [authority];
}
/** Close one listener and only the connections that belong to it. */
function closeServer(server) {
    server.closeAllConnections();
    return new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
/** Whether a request body names one of this plugin's administrator Remote methods. */
function mentionsRemoteNamespace(value, depth = 0) {
    if (depth > 6 || value === null || value === undefined)
        return false;
    if (typeof value === 'string')
        return value.startsWith('dshRemoteAccess/') || value.startsWith('dshRemoteAccess.');
    if (typeof value !== 'object')
        return false;
    if (Array.isArray(value))
        return value.some((item) => mentionsRemoteNamespace(item, depth + 1));
    return Object.entries(value).some(([key, child]) => key === 'method' && typeof child === 'string'
        ? child.startsWith('dshRemoteAccess/') || child.startsWith('dshRemoteAccess.')
        : mentionsRemoteNamespace(child, depth + 1));
}
/** Build a DSH Remote error envelope so the browser shows a readable reason. */
function rpcErrorEnvelope(body, code, message) {
    const rpcId = body && typeof body === 'object' && !Array.isArray(body) && typeof body.rpcId === 'string'
        ? body.rpcId
        : 'unknown';
    return { type: 'server-response', rpcId, result: { ok: false, error: { code, message, details: {} } } };
}
/** The workspace id of a `workspace/create` response, whatever its `created` flag. */
function workspaceIdOf(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return undefined;
    const workspace = value.workspace;
    if (!workspace || typeof workspace !== 'object' || Array.isArray(workspace))
        return undefined;
    const workspaceId = workspace.workspaceId;
    return typeof workspaceId === 'string' && workspaceId ? workspaceId : undefined;
}
/** Whether a `workspace/create` response actually created a new registration. */
function workspaceCreatedOf(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value) && value.created === true;
}
function isDeleted(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value) && value.deleted === true;
}
export class RemoteGateway {
    config;
    authenticatedUrl;
    log;
    /** One server per bound address; a config change only touches the addresses that changed. */
    servers = new Map();
    sockets = new Set();
    /** Sockets per bound address, so releasing one listener never touches another's traffic. */
    addressSockets = new Map();
    auth;
    allowedAuthorities = [];
    boundAddresses = [];
    publicAuthority;
    upstreamSessions = new Map();
    pendingUpstreamSessions = new Map();
    sessionGenerations = new Map();
    /** Live upgraded sockets per gateway user, so an access change can force a fresh baseline. */
    userSockets = new Map();
    authEpoch = 0;
    constructor(config, passwordHash, authenticatedUrl, users, grants = [], log) {
        this.config = config;
        this.authenticatedUrl = authenticatedUrl;
        this.log = log;
        this.auth = new AuthService({
            passwordHash: users && users.length > 0 ? undefined : passwordHash,
            users: users && users.length > 0 ? users : undefined,
            sessionTtlMinutes: config.sessionTtlMinutes,
            trustedProxies: config.trustedProxyCidrs
        });
        this.auth.syncWorkspaceGrants(grants);
    }
    async start() {
        if (this.servers.size)
            return;
        try {
            await this.syncListeners();
        }
        catch (error) {
            await this.stop();
            throw error;
        }
    }
    /**
     * Adopt a new configuration without dropping unrelated connections. Existing listeners and
     * their live sockets stay up; only added addresses bind and only removed ones close. Sessions
     * survive, so saving settings does not log every browser out.
     */
    async reconfigure(config, passwordHash, authenticatedUrl, users, grants) {
        const previous = this.config;
        this.config = config;
        this.authenticatedUrl = authenticatedUrl ?? this.authenticatedUrl;
        this.auth.updateOptions({ sessionTtlMinutes: config.sessionTtlMinutes, trustedProxies: config.trustedProxyCidrs });
        // A changed administrator password invalidates every session; anything else preserves them.
        if (users && users.length > 0) {
            const revoked = this.auth.syncUsers(users);
            if (revoked.length > 0) {
                this.authEpoch++;
                for (const id of revoked) {
                    this.upstreamSessions.delete(id);
                    this.pendingUpstreamSessions.delete(id);
                    this.sessionGenerations.delete(id);
                }
            }
        }
        else if (passwordHash !== undefined && passwordHash !== this.auth.passwordRecord()) {
            this.auth.setPasswordHash(passwordHash);
            this.revokeAllSessions();
        }
        // A new port means every listener must move, so release them before rebinding.
        if (previous.listenPort !== config.listenPort)
            for (const address of [...this.servers.keys()])
                await this.release(address);
        await this.syncListeners();
    }
    /** Bind newly enabled addresses and release disabled ones, leaving everything else untouched. */
    async syncListeners() {
        const addresses = resolveBindAddresses(this.config);
        if (!addresses.length)
            throw new Error('No listener address is available for the enabled access modes.');
        this.publicAuthority = this.config.tunnelEnabled && this.config.publicBaseUrl ? new URL(this.config.publicBaseUrl).host.toLowerCase() : undefined;
        // Every enabled mode shares one port, so each enabled address is its own socket and
        // the firewall still only ever needs a single port number.
        this.allowedAuthorities = [...new Set([...addresses.flatMap((address) => authorityAliases(address, this.config.listenPort)), this.publicAuthority].filter(Boolean))];
        for (const address of addresses)
            if (!this.servers.has(address))
                await this.listen(address);
        for (const address of [...this.servers.keys()])
            if (!addresses.includes(address))
                await this.release(address);
        this.boundAddresses = addresses;
    }
    async release(address) {
        const server = this.servers.get(address);
        if (!server)
            return;
        this.servers.delete(address);
        // server.close() waits for every connection, and upgraded WebSocket sockets are excluded
        // from closeAllConnections(), so destroy this address's sockets explicitly first.
        const owned = this.addressSockets.get(address);
        this.addressSockets.delete(address);
        for (const socket of owned ?? [])
            socket.destroy();
        await closeServer(server);
    }
    listen(address) {
        const server = createServer((req, res) => this.handle(req, res));
        server.on('upgrade', (req, socket, head) => this.handleUpgrade(req, socket, head));
        return new Promise((resolve, reject) => {
            // Register only after a successful bind, so a failed attempt never leaves a
            // never-listening server behind for stop() to choke on.
            const onError = (error) => { server.removeListener('listening', onListening); server.close(); reject(error); };
            const onListening = () => {
                server.off('error', onError);
                this.servers.set(address, server);
                const owned = new Set();
                this.addressSockets.set(address, owned);
                server.on('connection', (socket) => {
                    this.sockets.add(socket);
                    owned.add(socket);
                    socket.once('close', () => { this.sockets.delete(socket); owned.delete(socket); });
                });
                resolve();
            };
            server.once('error', onError);
            server.once('listening', onListening);
            server.listen(this.config.listenPort, address);
        });
    }
    async stop() {
        const servers = [...this.servers.values()];
        this.servers.clear();
        this.addressSockets.clear();
        this.boundAddresses = [];
        this.authEpoch++;
        this.upstreamSessions.clear();
        this.pendingUpstreamSessions.clear();
        this.sessionGenerations.clear();
        this.auth.revokeAll();
        if (!servers.length)
            return;
        for (const socket of this.sockets)
            socket.destroy();
        await Promise.all(servers.map((server) => closeServer(server)));
    }
    async bootstrapAdmin(password) {
        await this.auth.bootstrap(password);
        return this.auth.passwordRecord();
    }
    async changeAdminPassword(currentPassword, nextPassword) {
        const hash = await this.auth.changePassword(currentPassword, nextPassword);
        this.authEpoch++;
        this.upstreamSessions.clear();
        this.pendingUpstreamSessions.clear();
        this.sessionGenerations.clear();
        return hash;
    }
    passwordRecord() { return this.auth.passwordRecord(); }
    listUsers() { return this.auth.listUsers(); }
    userById(userId) { return this.auth.userById(userId); }
    async createUser(input) { return this.auth.createUser(input); }
    async changeUserPasswordByAdmin(userId, newPassword) {
        const hash = await this.auth.setUserPasswordByAdmin(userId, newPassword);
        this.clearUpstreamForUser(userId);
        return hash;
    }
    async renameUser(userId, username) { return this.auth.renameUser(userId, username); }
    setUserEnabled(userId, enabled) {
        const meta = this.auth.setUserEnabled(userId, enabled);
        if (!enabled)
            this.clearUpstreamForUser(userId);
        return meta;
    }
    deleteUser(userId) {
        const meta = this.auth.deleteUser(userId);
        this.clearUpstreamForUser(userId);
        return meta;
    }
    listSessionOwners() { return this.auth.listSessionOwners(); }
    listWorkspaceOwners() { return this.auth.listWorkspaceOwners(); }
    transferOwnership(sessionId, toUserId) { this.auth.transferOwnership(sessionId, toUserId); }
    transferWorkspaceOwnership(workspaceId, toUserId) { this.auth.transferWorkspaceOwnership(workspaceId, toUserId); }
    listWorkspaceGrants() { return this.auth.listWorkspaceGrants(); }
    assignWorkspace(workspaceId, userIds, sessionIds, wholeProject = false) {
        this.auth.assignWorkspace(workspaceId, userIds, sessionIds, wholeProject);
        // The Host pushes no workspace change for an assignment, so drop the affected
        // users' streams; their client reconnects and rebuilds a filtered baseline.
        for (const userId of userIds)
            this.closeUserSockets(userId);
    }
    revokeWorkspace(workspaceId, userId) {
        this.auth.revokeWorkspace(workspaceId, userId);
        const affected = userId ? [userId] : this.auth.listUsers().map((user) => user.id);
        for (const id of affected)
            this.closeUserSockets(id);
    }
    /** Force a user's Remote mux streams to reconnect (used after access changes). */
    closeUserSockets(userId) {
        const sockets = this.userSockets.get(userId);
        if (!sockets)
            return;
        this.userSockets.delete(userId);
        for (const socket of sockets)
            socket.destroy();
    }
    isSessionVisible(user, sessionId) { return this.auth.isSessionVisibleFor(user, sessionId); }
    /** Revoke one user's gateway sessions (every entry) and drop their upstream cookies. */
    revokeUserSessions(userId) {
        const revoked = this.auth.revokeUserSessions(userId);
        this.authEpoch++;
        for (const id of revoked) {
            this.upstreamSessions.delete(id);
            this.pendingUpstreamSessions.delete(id);
            this.sessionGenerations.delete(id);
        }
    }
    clearUpstreamForUser(userId) {
        for (const session of this.auth.sessions.listByUser(userId)) {
            this.upstreamSessions.delete(session.id);
            this.pendingUpstreamSessions.delete(session.id);
            this.sessionGenerations.delete(session.id);
        }
    }
    revokeAllSessions() { this.authEpoch++; this.auth.revokeAll(); this.upstreamSessions.clear(); this.pendingUpstreamSessions.clear(); this.sessionGenerations.clear(); }
    /** Addresses this gateway actually bound, for the settings page. */
    boundAuthorities() { return [...this.allowedAuthorities]; }
    /** Raw bound addresses, so the settings page can show which mode covers which address. */
    listenAddresses() { return [...this.boundAddresses]; }
    /** Drop cached upstream cookies whose gateway session is gone or expired. */
    pruneUpstreamSessions() {
        if (this.upstreamSessions.size < 256)
            return;
        for (const id of this.upstreamSessions.keys())
            if (!this.auth.sessions.find(id)) {
                this.upstreamSessions.delete(id);
                this.pendingUpstreamSessions.delete(id);
                this.sessionGenerations.delete(id);
            }
    }
    async privateCookie(sessionId) {
        this.pruneUpstreamSessions();
        if (!this.auth.sessions.find(sessionId)) {
            this.upstreamSessions.delete(sessionId);
            return undefined;
        }
        if (!this.authenticatedUrl)
            return undefined;
        const existing = this.upstreamSessions.get(sessionId);
        if (existing)
            return existing;
        const pending = this.pendingUpstreamSessions.get(sessionId);
        if (pending)
            return pending;
        const epoch = this.authEpoch;
        const session = this.auth.sessions.find(sessionId);
        const generation = this.sessionGenerations.get(sessionId) ?? 0;
        const exchange = upstreamCookie(this.config.target, this.authenticatedUrl).then((cookie) => {
            if (epoch !== this.authEpoch || (this.sessionGenerations.get(sessionId) ?? 0) !== generation || this.auth.sessions.find(sessionId) !== session)
                return '';
            this.upstreamSessions.set(sessionId, cookie);
            return cookie;
        });
        this.pendingUpstreamSessions.set(sessionId, exchange);
        try {
            return await exchange;
        }
        finally {
            if (this.pendingUpstreamSessions.get(sessionId) === exchange)
                this.pendingUpstreamSessions.delete(sessionId);
        }
    }
    writeSecurity(res, trustworthyOrigin = false) {
        for (const [key, value] of Object.entries(SECURITY_HEADERS))
            res.setHeader(key, value);
        if (trustworthyOrigin)
            res.setHeader(COOP_HEADER, 'same-origin');
    }
    /** Chrome honours COOP only on HTTPS or a loopback origin; elsewhere it just warns. */
    trustworthyOrigin(req) {
        if (this.config.publicBaseUrl?.startsWith('https://'))
            return true;
        const authority = effectiveAuthority(req, this.config.trustedProxyCidrs);
        if (!authority)
            return false;
        const host = (authority.startsWith('[') ? authority.slice(0, authority.indexOf(']') + 1) : authority.split(':')[0]).replace(/^\[|\]$/g, '').toLowerCase();
        return host === 'localhost' || host === '::1' || host.startsWith('127.');
    }
    json(res, status, body) {
        this.writeSecurity(res);
        res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(body));
    }
    showLogin(res) {
        res.setHeader('content-security-policy', loginCsp);
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        res.end(loginPage);
    }
    loginRedirect(res, path) {
        res.writeHead(303, { location: `/_dsh_remote/login?next=${encodeURIComponent(path)}` });
        res.end();
    }
    async readJson(req) {
        const limit = this.config.maxRequestBodyBytes;
        let bytes = 0;
        const chunks = [];
        for await (const chunk of req) {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += buffer.length;
            if (bytes > limit)
                throw new Error('Request body exceeds configured limit.');
            chunks.push(buffer);
        }
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
            throw new Error('Expected an object body.');
        return parsed;
    }
    async handle(req, res) {
        this.writeSecurity(res, this.trustworthyOrigin(req));
        if (!hostAllowed(req, this.allowedAuthorities, this.config.trustedProxyCidrs))
            return this.json(res, 421, { error: 'Unrecognized Host header.' });
        // Each access mode is its own entry: the public HTTPS entry alone gets a Secure cookie.
        const entry = this.publicAuthority !== undefined && normalizeAuthority(effectiveAuthority(req, this.config.trustedProxyCidrs) ?? '') === this.publicAuthority;
        const url = new URL(req.url ?? '/', 'http://gateway.invalid');
        const pathname = url.pathname;
        if (url.searchParams.has('token'))
            return this.json(res, 400, { error: 'Launch tokens are not accepted by this gateway.' });
        if (pathname === '/_dsh_remote/health' && (req.method === 'GET' || req.method === 'HEAD'))
            return this.json(res, 200, { status: 'ok' });
        if (pathname === '/favicon.ico' && (req.method === 'GET' || req.method === 'HEAD')) {
            res.writeHead(200, { 'content-type': 'image/svg+xml; charset=utf-8' });
            res.end(req.method === 'HEAD' ? undefined : favicon);
            return;
        }
        // Browsers fetch the web app manifest with credentials omitted, so a session check
        // could never pass and every page load logged an unauthorized error. DSH itself
        // serves this static file without authentication, so mirror that here.
        if (pathname === '/manifest.webmanifest' && (req.method === 'GET' || req.method === 'HEAD')) {
            try {
                proxyHttp(req, res, this.config.target, this.config.maxRequestBodyBytes, undefined);
            }
            catch {
                this.json(res, 502, { error: 'DSH upstream is unavailable.' });
            }
            return;
        }
        if (pathname === '/_dsh_remote/login' && req.method === 'GET') {
            if (this.auth.requireSession(req)) {
                res.writeHead(303, { location: '/' });
                res.end();
                return;
            }
            return this.showLogin(res);
        }
        if (pathname === '/_dsh_remote/login' && req.method === 'POST') {
            if (!originAllowed(req, this.allowedAuthorities, this.config.trustedProxyCidrs, this.config.publicBaseUrl))
                return this.json(res, 403, { error: 'Origin check failed.' });
            try {
                const body = await this.readJson(req);
                const login = await this.auth.login(String(body.username ?? ''), String(body.password ?? ''), req);
                if (!login.ok)
                    return this.json(res, 429, { error: 'Invalid credentials or too many attempts.', retryAfterSeconds: login.retryAfterSeconds });
                this.auth.setSessionCookie(res, login.session.id, entry);
                // A new account must not inherit the previous account's cached workspace and
                // session references; those stale ids are what a switched browser kept asking for.
                res.setHeader('clear-site-data', CLEAR_SITE_DATA);
                return this.json(res, 200, { csrfToken: login.session.csrfToken });
            }
            catch (error) {
                return this.json(res, 400, { error: error instanceof Error ? error.message : 'Invalid request.' });
            }
        }
        if (pathname === '/_dsh_remote/session' && req.method === 'GET') {
            const session = this.auth.requireSession(req);
            if (!session)
                return this.json(res, 401, { error: 'Login required.' });
            const user = this.auth.userById(session.userId);
            return this.json(res, 200, {
                csrfToken: session.csrfToken,
                user: user ? { id: user.id, username: user.username, role: user.role } : undefined,
            });
        }
        if (pathname === '/_dsh_remote/logout' && req.method === 'POST') {
            if (!originAllowed(req, this.allowedAuthorities, this.config.trustedProxyCidrs, this.config.publicBaseUrl) || !this.auth.requireCsrf(req))
                return this.json(res, 403, { error: 'CSRF check failed.' });
            const session = this.auth.requireSession(req);
            if (session) {
                this.sessionGenerations.set(session.id, (this.sessionGenerations.get(session.id) ?? 0) + 1);
                this.upstreamSessions.delete(session.id);
                this.pendingUpstreamSessions.delete(session.id);
            }
            this.auth.logout(req, res, entry);
            // Signing out is the other half of a switch: leave nothing behind for the next account.
            res.setHeader('clear-site-data', CLEAR_SITE_DATA);
            res.writeHead(204);
            res.end();
            return;
        }
        if (pathname.startsWith('/_dsh_remote/'))
            return this.json(res, 404, { error: 'Not found.' });
        const session = this.auth.requireSession(req);
        if (!session) {
            if (htmlNavigation(req))
                return this.loginRedirect(res, req.url ?? '/');
            return this.json(res, 401, { error: 'Login required.' });
        }
        if (!proxyWriteAllowed(req, this.allowedAuthorities, this.config.trustedProxyCidrs, this.config.publicBaseUrl))
            return this.json(res, 403, { error: 'Origin check failed.' });
        const declaredLength = Number(req.headers['content-length'] ?? 0);
        if (Number.isFinite(declaredLength) && declaredLength > this.config.maxRequestBodyBytes)
            return this.json(res, 413, { error: 'Request body exceeds configured limit.' });
        try {
            const cookie = await this.privateCookie(session.id);
            if (!this.auth.sessions.find(session.id))
                return this.json(res, 401, { error: 'Session expired.' });
            if (this.authenticatedUrl && !cookie)
                return this.json(res, 401, { error: 'Session expired.' });
            const user = this.auth.userById(session.userId);
            const needsInspection = user.role !== 'admin' || (req.method ?? 'GET') !== 'GET';
            if (!needsInspection) {
                proxyHttp(req, res, this.config.target, this.config.maxRequestBodyBytes, cookie);
                return;
            }
            // Read the body so ownership can be decided from its session ids; replay it upstream.
            const requestBody = await this.readBody(req);
            const parsedBody = tryParseJsonBody(requestBody);
            // The settings page hides administrator controls from a subuser, but the
            // Remote namespace must refuse them on the wire too: every dshRemoteAccess
            // method reads or mutates gateway configuration and user accounts.
            if (user.role !== 'admin' && mentionsRemoteNamespace(parsedBody))
                return this.json(res, 403, { error: 'Forbidden.' });
            const requested = extractRequestSessionIds(url, parsedBody);
            for (const sessionId of requested) {
                if (!this.auth.isSessionVisibleFor(user, sessionId))
                    return this.json(res, 403, { error: 'Forbidden.' });
            }
            const endpoint = `${pathname.replace(/^\/api\//, '').replace(/\./g, '/')}`;
            const mapJsonResponse = user.role === 'admin' ? undefined : (value) => {
                // A single new id in a response to a request that carried none claims it.
                if (requested.size === 0) {
                    const responseIds = extractSessionIdsFromJson(value);
                    if (responseIds.size === 1) {
                        const [only] = responseIds;
                        if (!this.auth.sessionOwners.explicit(only))
                            this.auth.registerSessionOwner(only, user.id);
                    }
                }
                // A newly created workspace belongs to its creator. Reusing a path that
                // is already registered (`created: false`) is only allowed when the
                // administrator assigned that project to this user; otherwise the user
                // is told to ask for an assignment instead of silently sharing it.
                if (endpoint === 'workspace/create') {
                    const workspaceId = workspaceIdOf(value);
                    if (workspaceId && workspaceCreatedOf(value))
                        this.auth.registerWorkspaceOwner(workspaceId, user.id);
                    if (workspaceId && !workspaceCreatedOf(value) && !this.auth.isWorkspaceVisible({ id: user.id, role: user.role }, workspaceId)) {
                        return rpcErrorEnvelope(parsedBody, 'workspace/not-assigned', '该项目已存在且尚未分配给你，请联系管理员在「远程访问网关 → 项目分配」中把该项目分配给你。');
                    }
                }
                if (endpoint === 'workspace/delete' && isDeleted(value)) {
                    const workspaceId = parsedBody?.workspaceId;
                    if (typeof workspaceId === 'string')
                        this.auth.forgetWorkspace(workspaceId);
                }
                this.harvestSessionFacts(value);
                return filterJsonForUser(value, (id) => this.auth.isSessionVisibleFor({ id: user.id, role: user.role }, id), {
                    isWorkspaceVisible: (workspace) => this.auth.isWorkspaceVisible({ id: user.id, role: user.role }, workspace.workspaceId, workspace.sessionIds),
                });
            };
            proxyHttp(req, res, this.config.target, this.config.maxRequestBodyBytes, cookie, { requestBody, mapJsonResponse });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : '';
            if (message.includes('exceeds configured limit'))
                return this.json(res, 413, { error: message });
            if (!res.headersSent)
                this.json(res, 502, { error: 'DSH upstream authentication failed.' });
        }
    }
    /**
     * Remember which session descends from which. DSH starts subagent and fork
     * sessions while a turn runs, so the user who started the turn never appears as
     * their owner; only the lineage says whose they are.
     */
    harvestSessionFacts(value, depth = 0) {
        if (depth > 8 || value === null || typeof value !== 'object')
            return;
        if (Array.isArray(value)) {
            for (const item of value)
                this.harvestSessionFacts(item, depth + 1);
            return;
        }
        const row = value;
        if (typeof row.sessionId === 'string' && typeof row.parentSessionId === 'string') {
            this.auth.registerSessionParent(row.sessionId, row.parentSessionId);
        }
        // A workspace view names its members; a whole-project share then covers them,
        // including sessions created after the assignment.
        if (typeof row.workspaceId === 'string' && Array.isArray(row.sessionIds)) {
            for (const sessionId of row.sessionIds)
                if (typeof sessionId === 'string')
                    this.auth.registerSessionWorkspace(sessionId, row.workspaceId);
        }
        for (const child of Object.values(row))
            this.harvestSessionFacts(child, depth + 1);
    }
    /** Read a request body with the same limit as the proxy, for inspection. */
    async readBody(req) {
        const limit = this.config.maxRequestBodyBytes;
        let bytes = 0;
        const chunks = [];
        for await (const chunk of req) {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            bytes += buffer.length;
            if (bytes > limit)
                throw new Error('Request body exceeds configured limit.');
            chunks.push(buffer);
        }
        return chunks.length === 0 ? undefined : Buffer.concat(chunks);
    }
    handleUpgrade(req, socket, head) {
        const url = new URL(req.url ?? '/', 'http://gateway.invalid');
        if (url.searchParams.has('token')) {
            socket.destroy();
            return;
        }
        if (!hostAllowed(req, this.allowedAuthorities, this.config.trustedProxyCidrs) || !websocketOriginAllowed(req, this.allowedAuthorities, this.config.trustedProxyCidrs, this.config.publicBaseUrl) || !this.auth.requireSession(req)) {
            this.log?.(`remote-access: refused an upgrade for ${url.pathname} because its host, origin or gateway session was not accepted`);
            socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
            socket.destroy();
            return;
        }
        const session = this.auth.requireSession(req);
        const user = this.auth.userById(session.userId);
        // Ownership is decided at stream open time and fixed for that stream.
        const handshaken = extractSessionIdsFromUrl(url);
        for (const sessionId of handshaken) {
            if (!this.auth.isSessionVisibleFor(user, sessionId)) {
                this.log?.(`remote-access: refused an upgrade from ${user.username} for ${url.pathname} because it named session ${sessionId}, which that user cannot see`);
                socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
                socket.destroy();
                return;
            }
        }
        void this.privateCookie(session.id).then((cookie) => {
            if (socket.destroyed)
                return;
            if (!this.auth.sessions.find(session.id)) {
                this.log?.(`remote-access: refused an upgrade for ${url.pathname} because the gateway session ended during the upstream exchange`);
                socket.destroy();
                return;
            }
            if (this.authenticatedUrl && !cookie) {
                this.log?.(`remote-access: refused an upgrade for ${url.pathname} because the upstream authentication cookie could not be obtained`);
                socket.destroy();
                return;
            }
            const authorizedAtOpen = new Set(handshaken);
            const owned = this.userSockets.get(user.id) ?? new Set();
            owned.add(socket);
            this.userSockets.set(user.id, owned);
            socket.once('close', () => {
                owned.delete(socket);
                if (owned.size === 0)
                    this.userSockets.delete(user.id);
            });
            const muxFilter = user.role === 'admin' ? undefined : new MuxFilter({
                isSessionVisible: (id) => this.auth.isSessionVisibleFor({ id: user.id, role: user.role }, id),
                isWorkspaceVisible: (workspace) => this.auth.isWorkspaceVisible({ id: user.id, role: user.role }, workspace.workspaceId, workspace.sessionIds),
                onWorkspaceSessions: (workspaceId, sessionIds) => { for (const sessionId of sessionIds)
                    this.auth.registerSessionWorkspace(sessionId, workspaceId); },
            });
            bridgeWebSocket(socket, head, req, this.config.target, cookie, {
                onClientMessage: (data) => {
                    const text = Buffer.isBuffer(data) ? data.toString('utf8') : Array.isArray(data) ? Buffer.concat(data).toString('utf8') : String(data);
                    if (!text.trimStart().startsWith('{'))
                        return true;
                    let parsed;
                    try {
                        parsed = JSON.parse(text);
                    }
                    catch {
                        return true;
                    }
                    let denied;
                    for (const sessionId of extractSessionIdsFromJson(parsed)) {
                        if (authorizedAtOpen.has(sessionId))
                            continue;
                        if (this.auth.isSessionVisibleFor({ id: user.id, role: user.role }, sessionId))
                            continue;
                        denied = sessionId;
                        break;
                    }
                    if (denied !== undefined) {
                        // One stale or unrelated session id must fail only the stream that asked for
                        // it. Closing the shared socket made the Client reconnect in a loop, which is
                        // exactly what a subuser saw on a second machine.
                        this.log?.(`remote-access: refused a message from ${user.username} referencing session ${denied}, which that user cannot see`);
                        const frame = parsed;
                        if (typeof frame.streamId !== 'string')
                            return false;
                        return JSON.stringify({ type: 'error', streamId: frame.streamId, error: { code: 'session/forbidden', message: 'This session belongs to another user.' } });
                    }
                    try {
                        if (muxFilter) {
                            muxFilter.noteClientMessage(parsed);
                            muxFilter.noteStreamEnd(parsed);
                        }
                    }
                    catch {
                        return true;
                    }
                    return true;
                },
                onUpstreamMessage: muxFilter ? (data) => {
                    const text = Buffer.isBuffer(data) ? data.toString('utf8') : Array.isArray(data) ? Buffer.concat(data).toString('utf8') : String(data);
                    if (!text.trimStart().startsWith('{'))
                        return undefined;
                    try {
                        const parsed = JSON.parse(text);
                        // Session frames carry the parent of a subagent run; remember it before
                        // filtering so the same frame is not refused for the user who started it.
                        this.harvestSessionFacts(parsed);
                        const filtered = muxFilter.filterServerMessage(parsed);
                        return filtered === null ? null : JSON.stringify(filtered);
                    }
                    catch {
                        return undefined;
                    }
                } : undefined,
                // 1000/1005 are an ordinary page teardown; anything else explains a tab that
                // keeps announcing "reconnecting" without a visible request error.
                onClose: ({ clientCode, clientReason, upstreamCode, upstreamReason }) => {
                    if (clientCode === 1000 || clientCode === 1005)
                        return;
                    this.log?.(`remote-access: multiplexed socket for ${user.username} closed on ${url.pathname} (client ${clientCode ?? 'none'} ${clientReason ?? ''}; upstream ${upstreamCode ?? 'none'} ${upstreamReason ?? ''})`.replace(/\s+;/g, ';').replace(/\s+\)/, ')'));
                },
            });
        }).catch(() => {
            if (!socket.destroyed) {
                socket.write('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n');
                socket.destroy();
            }
        });
    }
}
//# sourceMappingURL=remote-gateway.js.map