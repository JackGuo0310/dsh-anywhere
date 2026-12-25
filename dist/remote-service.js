var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
import { assertSafeConfig, resolveBindAddresses } from './config.js';
import { FrpTunnelProvider } from './tunnel/frp.js';
import { CustomCommandTunnelProvider } from './tunnel/custom-command.js';
import { adoptTunnel, hostedTunnel, releaseTunnel, shutdownTunnel, tunnelKey } from './tunnel/host.js';
import { reconcileGateway, releaseGateway, shutdownGateway } from './gateway/host.js';
import { detectTailscale } from './network/tailscale.js';
import { hashPassword } from './security/password.js';
import { ADMIN_USER_ID, secretRefForUser, toUserMeta } from './security/users.js';
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
/**
 * Collect this host's current Web entry URL. The launch token is minted per process, so the
 * URL is published and read on every exchange and never cached. The origin, path and token
 * shape stay validated by `upstream-auth` before the token leaves the loopback link.
 */
function publishedEntryUrl(ctx, baseUrl) {
    const host = ctx;
    const webServer = typeof host.get === 'function' ? host.get('webServer') : undefined;
    if (webServer === undefined || typeof host.emit !== 'function')
        throw new Error('remote-access: the DSH web server is unavailable');
    const entries = [];
    host.emit(webServer, 'webserver/entry-url', baseUrl, entries);
    const entry = entries.find((candidate) => /[?&]token=/.test(candidate?.url ?? ''));
    if (!entry)
        throw new Error('remote-access: no token entry published upstream');
    return entry.url;
}
function redactConfig(config) {
    return {
        ...config,
        frp: config.frp ? { ...config.frp } : undefined,
        tunnel: config.frp ? 'frp' : config.customCommandEnabled ? 'custom-command' : undefined,
    };
}
function objectOf(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error('Configuration must be an object.');
    return value;
}
function optionalSecret(value) {
    return typeof value === 'string' && value.length ? value : undefined;
}
function stringOf(value, field) {
    if (typeof value !== 'string' || !value)
        throw new Error(`${field} is required.`);
    return value;
}
/** Whether a saved configuration asks for the tunnel to run by itself. */
function startsWithDsh(config) {
    return config.frp?.startWithDsh === true || config.customCommandEnabled === true;
}
/** Host RPC surface. It never returns passwords, password hashes, tokens, or credential references. */
let RemoteAccessService = (() => {
    let _classSuper = TypertRemoteService;
    let _instanceExtraInitializers = [];
    let _status_decorators;
    let _saveConfig_decorators;
    let _secretStatus_decorators;
    let _listWorkspaces_decorators;
    let _sessionTitles_decorators;
    let _listWorkspaceGrants_decorators;
    let _assignWorkspace_decorators;
    let _revokeWorkspace_decorators;
    let _discoverNetwork_decorators;
    let _detectTailscale_decorators;
    let _startTunnel_decorators;
    let _restartTunnel_decorators;
    let _changePassword_decorators;
    let _revokeAllSessions_decorators;
    let _listUsers_decorators;
    let _createUser_decorators;
    let _setUserPassword_decorators;
    let _setUserEnabled_decorators;
    let _deleteUser_decorators;
    let _renameUser_decorators;
    let _listSessionOwners_decorators;
    let _transferOwnership_decorators;
    return class RemoteAccessService extends _classSuper {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            _status_decorators = [Remote('status')];
            _saveConfig_decorators = [Remote('saveCommonConfig')];
            _secretStatus_decorators = [Remote('secretStatus')];
            _listWorkspaces_decorators = [Remote('listWorkspaces')];
            _sessionTitles_decorators = [Remote('sessionTitles')];
            _listWorkspaceGrants_decorators = [Remote('listWorkspaceGrants')];
            _assignWorkspace_decorators = [Remote('assignWorkspace')];
            _revokeWorkspace_decorators = [Remote('revokeWorkspace')];
            _discoverNetwork_decorators = [Remote('discoverNetwork')];
            _detectTailscale_decorators = [Remote('detectTailscale')];
            _startTunnel_decorators = [Remote('startTunnel')];
            _restartTunnel_decorators = [Remote('restartTunnel')];
            _changePassword_decorators = [Remote('changePassword')];
            _revokeAllSessions_decorators = [Remote('revokeAllSessions')];
            _listUsers_decorators = [Remote('listUsers')];
            _createUser_decorators = [Remote('createUser')];
            _setUserPassword_decorators = [Remote('setUserPassword')];
            _setUserEnabled_decorators = [Remote('setUserEnabled')];
            _deleteUser_decorators = [Remote('deleteUser')];
            _renameUser_decorators = [Remote('renameUser')];
            _listSessionOwners_decorators = [Remote('listSessionOwners')];
            _transferOwnership_decorators = [Remote('transferOwnership')];
            __esDecorate(this, null, _status_decorators, { kind: "method", name: "status", static: false, private: false, access: { has: obj => "status" in obj, get: obj => obj.status }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _saveConfig_decorators, { kind: "method", name: "saveConfig", static: false, private: false, access: { has: obj => "saveConfig" in obj, get: obj => obj.saveConfig }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _secretStatus_decorators, { kind: "method", name: "secretStatus", static: false, private: false, access: { has: obj => "secretStatus" in obj, get: obj => obj.secretStatus }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listWorkspaces_decorators, { kind: "method", name: "listWorkspaces", static: false, private: false, access: { has: obj => "listWorkspaces" in obj, get: obj => obj.listWorkspaces }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _sessionTitles_decorators, { kind: "method", name: "sessionTitles", static: false, private: false, access: { has: obj => "sessionTitles" in obj, get: obj => obj.sessionTitles }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listWorkspaceGrants_decorators, { kind: "method", name: "listWorkspaceGrants", static: false, private: false, access: { has: obj => "listWorkspaceGrants" in obj, get: obj => obj.listWorkspaceGrants }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _assignWorkspace_decorators, { kind: "method", name: "assignWorkspace", static: false, private: false, access: { has: obj => "assignWorkspace" in obj, get: obj => obj.assignWorkspace }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _revokeWorkspace_decorators, { kind: "method", name: "revokeWorkspace", static: false, private: false, access: { has: obj => "revokeWorkspace" in obj, get: obj => obj.revokeWorkspace }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _discoverNetwork_decorators, { kind: "method", name: "discoverNetwork", static: false, private: false, access: { has: obj => "discoverNetwork" in obj, get: obj => obj.discoverNetwork }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _detectTailscale_decorators, { kind: "method", name: "detectTailscale", static: false, private: false, access: { has: obj => "detectTailscale" in obj, get: obj => obj.detectTailscale }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _startTunnel_decorators, { kind: "method", name: "startTunnel", static: false, private: false, access: { has: obj => "startTunnel" in obj, get: obj => obj.startTunnel }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _restartTunnel_decorators, { kind: "method", name: "restartTunnel", static: false, private: false, access: { has: obj => "restartTunnel" in obj, get: obj => obj.restartTunnel }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _changePassword_decorators, { kind: "method", name: "changePassword", static: false, private: false, access: { has: obj => "changePassword" in obj, get: obj => obj.changePassword }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _revokeAllSessions_decorators, { kind: "method", name: "revokeAllSessions", static: false, private: false, access: { has: obj => "revokeAllSessions" in obj, get: obj => obj.revokeAllSessions }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listUsers_decorators, { kind: "method", name: "listUsers", static: false, private: false, access: { has: obj => "listUsers" in obj, get: obj => obj.listUsers }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createUser_decorators, { kind: "method", name: "createUser", static: false, private: false, access: { has: obj => "createUser" in obj, get: obj => obj.createUser }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _setUserPassword_decorators, { kind: "method", name: "setUserPassword", static: false, private: false, access: { has: obj => "setUserPassword" in obj, get: obj => obj.setUserPassword }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _setUserEnabled_decorators, { kind: "method", name: "setUserEnabled", static: false, private: false, access: { has: obj => "setUserEnabled" in obj, get: obj => obj.setUserEnabled }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _deleteUser_decorators, { kind: "method", name: "deleteUser", static: false, private: false, access: { has: obj => "deleteUser" in obj, get: obj => obj.deleteUser }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _renameUser_decorators, { kind: "method", name: "renameUser", static: false, private: false, access: { has: obj => "renameUser" in obj, get: obj => obj.renameUser }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _listSessionOwners_decorators, { kind: "method", name: "listSessionOwners", static: false, private: false, access: { has: obj => "listSessionOwners" in obj, get: obj => obj.listSessionOwners }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _transferOwnership_decorators, { kind: "method", name: "transferOwnership", static: false, private: false, access: { has: obj => "transferOwnership" in obj, get: obj => obj.transferOwnership }, metadata: _metadata }, null, _instanceExtraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        config = __runInitializers(this, _instanceExtraInitializers);
        gateway;
        tunnel;
        constructor(ctx, config) {
            super(ctx, 'dshRemoteAccess', { namespace: 'dshRemoteAccess' });
            this.config = config;
        }
        async start() {
            const usersWithHashes = await this.loadUsers();
            const passwordHash = usersWithHashes.find((user) => user.role === 'admin')?.passwordHash;
            // The base URL must stay this gateway's loopback target: the exchange checks the origin.
            const authenticatedUrl = () => {
                const baseUrl = `${this.config.target.protocol}://${this.config.target.host}:${this.config.target.port}/`;
                try {
                    return publishedEntryUrl(this.ctx, baseUrl);
                }
                catch (error) {
                    // Older hosts publish no entry URL and still hand the token out through Connection.
                    const connection = this.ctx.get('connection');
                    if (connection && typeof connection.authenticatedUrl === 'function')
                        return connection.authenticatedUrl(baseUrl);
                    throw error;
                }
            };
            // The gateway outlives a configuration remount; only the addresses that changed rebind.
            this.gateway = await reconcileGateway(this.config, passwordHash, authenticatedUrl, usersWithHashes.length > 0 ? usersWithHashes : undefined, this.config.workspaceGrants, (message) => this.ctx.logger?.warn?.(message));
            try {
                this.tunnel = await adoptTunnel(tunnelKey(this.config), () => this.createTunnel());
                if (this.tunnel && startsWithDsh(this.config))
                    await this.tunnel.start();
            }
            catch (error) {
                try {
                    await this.stop();
                }
                catch { /* Preserve the startup failure. */ }
                throw error;
            }
        }
        /** The plugin was disposed: stop managed children now, but let a remount re-adopt them. */
        release() {
            this.tunnel = undefined;
            this.gateway = undefined;
            releaseTunnel();
            releaseGateway();
        }
        async stop() {
            this.tunnel = undefined;
            this.gateway = undefined;
            try {
                await shutdownTunnel();
            }
            finally {
                await shutdownGateway();
            }
        }
        async status() {
            const usersWithHashes = this.gateway ? this.gateway.listUsers().map((meta) => ({ ...meta, passwordHash: this.gateway.userById(meta.id)?.passwordHash })) : await this.loadUsers();
            const administratorConfigured = usersWithHashes.some((user) => !!user.passwordHash);
            // A remount hands the running child to the next instance, so read the host when this one
            // was already disposed.
            const tunnel = this.tunnel ?? hostedTunnel();
            return {
                configured: redactConfig(this.config),
                running: !!this.gateway,
                bound: this.gateway?.boundAuthorities() ?? [],
                addresses: this.gateway?.listenAddresses() ?? [],
                administratorConfigured,
                users: usersWithHashes.map((user) => toUserMeta(user)),
                tunnel: tunnel ? { id: tunnel.id, ...tunnel.status() } : undefined,
            };
        }
        async saveConfig(request) {
            const submitted = objectOf(request?.config);
            const secrets = objectOf(request?.secrets ?? {});
            const administratorConfigured = (await this.loadUsers()).some((user) => !!user.passwordHash);
            const submittedUsers = Array.isArray(submitted.users) ? submitted.users : this.config.users;
            const submittedGrants = Array.isArray(submitted.workspaceGrants) ? submitted.workspaceGrants : this.config.workspaceGrants;
            const next = assertSafeConfig({ ...submitted, version: this.config.version, adminConfigured: administratorConfigured, users: submittedUsers, workspaceGrants: submittedGrants });
            const secretWrites = [
                [next.frp?.tokenSecretRef, optionalSecret(secrets.frpToken)],
                [next.frp?.stcpSecretRef, optionalSecret(secrets.stcpSecret)],
            ];
            for (const [ref, value] of secretWrites)
                if (ref && value)
                    await this.credentials().set(ref, value);
            // Resolve before the edit: reconciling the entry disposes this instance.
            const token = next.frp?.authMethod === 'token' ? await this.resolveCredential(next.frp.tokenSecretRef) : undefined;
            const stcpSecret = next.frp?.transport === 'stcp' ? await this.resolveCredential(next.frp.stcpSecretRef) : undefined;
            const editor = this.ctx.get('configEditor');
            if (!editor)
                throw new Error('DSH configuration editor is unavailable.');
            const entry = editor.entries().find((item) => item.options?.id === 'dsh-remote-access' || item.options?.name === '@jackguo0310/dsh-anywhere');
            if (!entry)
                throw new Error('Remote access configuration entry was not found.');
            await editor.edit(entry, () => ({ ...next }));
            await this.startSavedTunnel(next, token, stcpSecret);
            return { saved: true, secretsUpdated: secretWrites.filter(([ref, value]) => ref && value).length };
        }
        /** Persisted user rows for the users that currently exist (created ones included). */
        async currentUserConfigs() {
            const metas = this.gateway ? this.gateway.listUsers() : (await this.loadUsers()).map((user) => toUserMeta(user));
            return metas.map((meta) => {
                const persisted = this.config.users.find((item) => item.id === meta.id);
                return persisted
                    ? { ...persisted, username: meta.username, role: meta.role, enabled: meta.enabled }
                    : { id: meta.id, username: meta.username, role: meta.role, enabled: meta.enabled, createdAt: meta.createdAt, passwordSecretRef: secretRefForUser(meta.id) };
            });
        }
        async persistUsers(users, grants = this.config.workspaceGrants) {
            const next = assertSafeConfig({ ...this.config, users, workspaceGrants: grants, version: this.config.version, adminConfigured: (await this.loadUsers()).some((user) => !!user.passwordHash) || users.length > 0 });
            const editor = this.ctx.get('configEditor');
            if (!editor)
                return;
            const entry = editor.entries().find((item) => item.options?.id === 'dsh-remote-access' || item.options?.name === '@jackguo0310/dsh-anywhere');
            if (!entry)
                return;
            await editor.edit(entry, () => ({ ...next }));
        }
        /**
         * Ticking "start with DSH" has to take effect on the save that ticks it, not at the next DSH
         * restart. The remount may also have left no child behind, so the tunnel is adopted here and
         * the settings page reads the real state from status().
         */
        async startSavedTunnel(config, token, stcpSecret) {
            try {
                const tunnel = await adoptTunnel(tunnelKey(config), () => this.createTunnel(config, token, stcpSecret));
                if (tunnel)
                    this.tunnel = tunnel;
                if (tunnel && startsWithDsh(config))
                    await tunnel.start();
            }
            catch (error) {
                this.ctx.logger?.warn?.(error instanceof Error ? error : new Error(String(error)));
            }
        }
        async secretStatus() {
            const credentials = this.credentials();
            const refs = {
                administrator: this.config.adminPasswordSecretRef,
                frpToken: this.config.frp?.tokenSecretRef,
                stcpSecret: this.config.frp?.stcpSecretRef,
            };
            for (const user of this.config.users ?? [])
                refs[`user:${user.id}`] = user.passwordSecretRef;
            const result = {};
            for (const [key, ref] of Object.entries(refs))
                result[key] = ref ? await credentials.describe(ref) : { configured: false, writable: true };
            return result;
        }
        /**
         * List the Host's registered projects for the assignment picker. DSH publishes no
         * `workspace/list` Remote endpoint — only the `workspace/follow` stream — so the Host
         * reads its own registry instead of reconstructing the baseline from a stream.
         */
        async listWorkspaces() {
            const registry = this.ctx.get('workspaceRegistry');
            if (!registry || typeof registry.list !== 'function')
                return { workspaces: [] };
            const environments = registry.environments;
            const pathOf = (workspace) => {
                const environmentId = workspace.defaultEnvironmentId;
                if (typeof environmentId === 'string' && environmentId) {
                    try {
                        const directory = environments?.mainDirectory?.(environmentId);
                        if (typeof directory === 'string' && directory.length > 0)
                            return directory;
                    }
                    catch { /* An older host has no environments; a stale id falls back to its own path. */ }
                }
                return typeof workspace.path === 'string' ? workspace.path : '';
            };
            const workspaces = registry.list().flatMap((workspace) => {
                const workspaceId = typeof workspace.id === 'string' ? workspace.id : workspace.workspaceId;
                if (!workspaceId)
                    return [];
                const path = pathOf(workspace);
                const title = typeof workspace.title === 'string' && workspace.title.length > 0 ? workspace.title : path || workspaceId;
                return [{ workspaceId, title, path, sessionIds: [...(workspace.sessionIds ?? [])] }];
            });
            return { workspaces };
        }
        /**
         * Titles for the sessions the assignment picker is about to show. Reading one
         * page at a time keeps the log fold off the settings page's first render.
         */
        async sessionTitles(request) {
            const requested = Array.isArray(request?.sessionIds)
                ? request.sessionIds.filter((id) => typeof id === 'string' && id.length > 0).slice(0, 50)
                : [];
            const titles = {};
            const query = this.ctx.get('sessionQuery');
            if (requested.length > 0 && query && typeof query.readTitle === 'function') {
                await Promise.all(requested.map(async (sessionId) => {
                    try {
                        const snapshot = await query.readTitle(sessionId);
                        if (snapshot && typeof snapshot.title === 'string' && snapshot.title.length > 0)
                            titles[sessionId] = snapshot.title;
                    }
                    catch { /* a missing title keeps the session id as its label. */ }
                }));
            }
            return { titles };
        }
        async listWorkspaceGrants() {
            const grants = this.gateway?.listWorkspaceGrants() ?? this.config.workspaceGrants.map((grant) => ({ ...grant }));
            const users = this.gateway ? this.gateway.listUsers() : (await this.loadUsers()).map((user) => toUserMeta(user));
            return { grants, users };
        }
        /**
         * Share one project with one or more users. Either the whole project is shared —
         * every session in it, including ones created later — or a session subset the
         * caller picked; a bare session is never assigned on its own.
         */
        async assignWorkspace(request) {
            const workspaceId = stringOf(request?.workspaceId, 'workspaceId');
            const userIds = Array.isArray(request?.userIds) ? request.userIds.filter((id) => typeof id === 'string' && id.length > 0) : [];
            const wholeProject = request?.wholeProject === true;
            const sessionIds = wholeProject ? [] : Array.isArray(request?.sessionIds) ? request.sessionIds.filter((id) => typeof id === 'string' && id.length > 0) : [];
            if (userIds.length === 0)
                throw new Error('Select at least one user.');
            if (this.gateway)
                this.gateway.assignWorkspace(workspaceId, userIds, sessionIds, wholeProject);
            const grants = mergeGrants(this.config.workspaceGrants, workspaceId, userIds, sessionIds, wholeProject);
            await this.persistUsers(await this.currentUserConfigs(), grants);
            return { assigned: true, workspaceId, userIds, sessionIds, wholeProject };
        }
        async revokeWorkspace(request) {
            const workspaceId = stringOf(request?.workspaceId, 'workspaceId');
            const userId = typeof request?.userId === 'string' && request.userId ? request.userId : undefined;
            if (this.gateway)
                this.gateway.revokeWorkspace(workspaceId, userId);
            const grants = this.config.workspaceGrants.filter((grant) => grant.workspaceId !== workspaceId || (userId !== undefined && grant.userId !== userId));
            await this.persistUsers(await this.currentUserConfigs(), grants);
            return { revoked: true };
        }
        async discoverNetwork() {
            // Report exactly what the LAN listener would bind, so the UI cannot drift from the gateway.
            const lanIpv4 = resolveBindAddresses({ ...this.config, listeners: { local: false, lan: true, tailscale: false } })
                .filter((address) => address !== '127.0.0.1');
            return { lanIpv4, gatewayPort: this.config.listenPort };
        }
        async detectTailscale() {
            return detectTailscale();
        }
        async startTunnel() {
            if (!this.tunnel)
                throw new Error('No tunnel provider is configured.');
            return { id: this.tunnel.id, ...(await this.tunnel.start()) };
        }
        async restartTunnel() {
            if (!this.tunnel)
                throw new Error('No tunnel provider is configured.');
            return { id: this.tunnel.id, ...(await this.tunnel.restart()) };
        }
        async changePassword(request) {
            if (!this.config.adminPasswordSecretRef)
                throw new Error('Administrator password credential reference is not configured.');
            if (!request || typeof request.newPassword !== 'string')
                throw new Error('A new administrator password is required.');
            const usersWithHashes = await this.loadUsers();
            const storedHash = usersWithHashes.find((user) => user.role === 'admin')?.passwordHash;
            const runtimeHash = this.gateway?.passwordRecord();
            const initializing = !storedHash && !runtimeHash;
            if (!initializing && !this.gateway)
                throw new Error('Gateway is not running. Start it before changing the administrator password.');
            if (!initializing && typeof request.currentPassword !== 'string')
                throw new Error('The current administrator password is required.');
            if (initializing) {
                const nextHash = await hashPassword(request.newPassword);
                await this.credentials().set(this.config.adminPasswordSecretRef, nextHash);
                if (this.gateway) {
                    try {
                        this.gateway.revokeUserSessions(ADMIN_USER_ID);
                    }
                    catch { /* no sessions yet */ }
                }
                await this.persistUsers([
                    ...this.config.users.filter((user) => user.id !== ADMIN_USER_ID),
                    { id: ADMIN_USER_ID, username: 'admin', role: 'admin', enabled: true, createdAt: new Date().toISOString(), passwordSecretRef: this.config.adminPasswordSecretRef },
                ]);
                return { changed: true, initialized: true, sessionsRevoked: false };
            }
            const nextHash = await this.gateway.changeAdminPassword(request.currentPassword, request.newPassword);
            try {
                await this.credentials().set(this.config.adminPasswordSecretRef, nextHash);
            }
            catch (error) {
                // Do not leave a runtime-only password after credential persistence fails.
                await this.stop();
                throw error;
            }
            await this.persistUsers([
                ...this.config.users.map((user) => user.id === ADMIN_USER_ID ? { ...user, passwordSecretRef: user.passwordSecretRef ?? this.config.adminPasswordSecretRef } : user),
            ]);
            return { changed: true, initialized: false, sessionsRevoked: true };
        }
        async revokeAllSessions() {
            if (!this.gateway)
                throw new Error('Gateway is not running.');
            this.gateway.revokeAllSessions();
            return { revoked: true };
        }
        async listUsers() {
            if (this.gateway)
                return { users: this.gateway.listUsers() };
            return { users: (await this.loadUsers()).map((user) => toUserMeta(user)) };
        }
        async createUser(request) {
            const username = stringOf(request?.username, 'username');
            const password = stringOf(request?.password, 'password');
            const role = request?.role === 'admin' ? 'admin' : 'user';
            if (this.gateway) {
                const meta = await this.gateway.createUser({ username, password, role });
                const secretRef = secretRefForUser(meta.id);
                const hash = this.gateway.userById(meta.id)?.passwordHash;
                if (hash)
                    await this.credentials().set(secretRef, hash);
                const userConfigs = await this.userConfigsAfter(`${meta.id}:${meta.username}`);
                await this.persistUsers(userConfigs);
                return { user: meta };
            }
            const hash = await hashPassword(password);
            const id = username.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'user';
            const secretRef = secretRefForUser(id);
            await this.credentials().set(secretRef, hash);
            const configs = await this.userConfigsAfter(`${id}:${username}`);
            await this.persistUsers(configs);
            return { user: { id, username, role, enabled: true, createdAt: new Date().toISOString() } };
        }
        async userConfigsAfter(key) {
            const existing = this.gateway ? this.gateway.listUsers() : (await this.loadUsers()).map((user) => toUserMeta(user));
            const next = existing.map((meta) => {
                const persisted = this.config.users.find((item) => item.id === meta.id);
                if (persisted)
                    return persisted;
                if (`${meta.id}:${meta.username}` === key) {
                    return { id: meta.id, username: meta.username, role: meta.role, enabled: meta.enabled, createdAt: meta.createdAt, passwordSecretRef: secretRefForUser(meta.id) };
                }
                return { id: meta.id, username: meta.username, role: meta.role, enabled: meta.enabled, createdAt: meta.createdAt, passwordSecretRef: secretRefForUser(meta.id) };
            });
            for (const persisted of this.config.users)
                if (!next.some((item) => item.id === persisted.id))
                    next.push(persisted);
            return next;
        }
        async setUserPassword(request) {
            const userId = stringOf(request?.userId, 'userId');
            const newPassword = stringOf(request?.newPassword, 'newPassword');
            if (this.gateway) {
                const hash = await this.gateway.changeUserPasswordByAdmin(userId, newPassword);
                const secretRef = this.config.users.find((item) => item.id === userId)?.passwordSecretRef ?? secretRefForUser(userId);
                await this.credentials().set(secretRef, hash);
                return { changed: true, sessionsRevoked: true };
            }
            const hash = await hashPassword(newPassword);
            const secretRef = this.config.users.find((item) => item.id === userId)?.passwordSecretRef ?? secretRefForUser(userId);
            await this.credentials().set(secretRef, hash);
            return { changed: true, sessionsRevoked: true };
        }
        async setUserEnabled(request) {
            const userId = stringOf(request?.userId, 'userId');
            const enabled = request?.enabled === true;
            if (this.gateway) {
                const meta = this.gateway.setUserEnabled(userId, enabled);
                const users = this.config.users.map((item) => item.id === userId ? { ...item, enabled } : item);
                await this.persistUsers(users);
                return { user: meta };
            }
            const users = this.config.users.map((item) => item.id === userId ? { ...item, enabled } : item);
            if (!users.some((item) => item.id === userId))
                throw new Error('User not found.');
            if (userId === ADMIN_USER_ID && !enabled && users.filter((item) => item.role === 'admin' && item.enabled).length === 0)
                throw new Error('At least one enabled administrator is required.');
            await this.persistUsers(users);
            const updated = users.find((item) => item.id === userId);
            return { user: { id: updated.id, username: updated.username, role: updated.role, enabled: updated.enabled, createdAt: updated.createdAt } };
        }
        async deleteUser(request) {
            const userId = stringOf(request?.userId, 'userId');
            if (this.gateway) {
                const meta = this.gateway.deleteUser(userId);
                await this.persistUsers(this.config.users.filter((item) => item.id !== userId));
                return { deleted: meta };
            }
            const target = this.config.users.find((item) => item.id === userId);
            if (!target)
                throw new Error('User not found.');
            if (target.role === 'admin' && this.config.users.filter((item) => item.role === 'admin').length <= 1)
                throw new Error('At least one administrator user is required.');
            await this.persistUsers(this.config.users.filter((item) => item.id !== userId));
            return { deleted: { id: target.id, username: target.username, role: target.role, enabled: target.enabled, createdAt: target.createdAt } };
        }
        async renameUser(request) {
            const userId = stringOf(request?.userId, 'userId');
            const username = stringOf(request?.username, 'username');
            if (this.gateway) {
                const meta = await this.gateway.renameUser(userId, username);
                const users = this.config.users.map((item) => item.id === userId ? { ...item, username } : item);
                await this.persistUsers(users);
                return { user: meta };
            }
            const users = this.config.users.map((item) => item.id === userId ? { ...item, username } : item);
            await this.persistUsers(users);
            const updated = users.find((item) => item.id === userId);
            return { user: { id: updated.id, username: updated.username, role: updated.role, enabled: updated.enabled, createdAt: updated.createdAt } };
        }
        async listSessionOwners() {
            if (!this.gateway)
                throw new Error('Gateway is not running.');
            return { owners: this.gateway.listSessionOwners(), users: this.gateway.listUsers() };
        }
        async transferOwnership(request) {
            if (!this.gateway)
                throw new Error('Gateway is not running.');
            const sessionId = stringOf(request?.sessionId, 'sessionId');
            const toUserId = stringOf(request?.toUserId, 'userId');
            this.gateway.transferOwnership(sessionId, toUserId);
            return { transferred: true, sessionId, ownerUserId: toUserId };
        }
        async createTunnel(config = this.config, token, stcpSecret) {
            // The switch decides whether the tunnel runs. The provider settings stay saved, so
            // turning the tunnel back on needs no retyping.
            if (!config.tunnelEnabled)
                return undefined;
            if (config.frp) {
                const secret = token ?? await this.resolveCredential(config.frp.tokenSecretRef);
                const stcp = stcpSecret ?? await this.resolveCredential(config.frp.stcpSecretRef);
                if (config.frp.authMethod === 'token' && !secret)
                    throw new Error('FRP token credential could not be resolved.');
                if (config.frp.transport === 'stcp' && !stcp)
                    throw new Error('STCP secret credential could not be resolved.');
                return new FrpTunnelProvider({ gatewayTarget: { host: '127.0.0.1', port: config.listenPort }, frp: config.frp, token: secret, stcpSecret: stcp });
            }
            if (config.customCommandEnabled && config.customCommand) {
                return new CustomCommandTunnelProvider(config.customCommand.command, config.customCommand.args, true);
            }
            return undefined;
        }
        credentials() {
            const credentials = this.ctx.get('credentials');
            if (!credentials)
                throw new Error('DSH credentials service is required when a secret reference is configured.');
            return credentials;
        }
        async resolveCredential(ref) {
            if (!ref)
                return undefined;
            return (await this.credentials().resolve(ref))?.value;
        }
        async loadUsers() {
            const users = this.config.users ?? [];
            const out = [];
            for (const user of users) {
                const secretRef = user.passwordSecretRef ?? (user.role === 'admin' && user.id === ADMIN_USER_ID ? this.config.adminPasswordSecretRef : undefined);
                const passwordHash = await this.resolveCredential(secretRef);
                out.push({ id: user.id, username: user.username, role: user.role, enabled: user.enabled, createdAt: user.createdAt, passwordHash });
            }
            if (out.length === 0) {
                const legacyHash = await this.resolveCredential(this.config.adminPasswordSecretRef);
                if (legacyHash)
                    out.push({ id: ADMIN_USER_ID, username: 'admin', role: 'admin', enabled: true, createdAt: '1970-01-01T00:00:00.000Z', passwordHash: legacyHash });
            }
            return out;
        }
        async loadPasswordHash() {
            const users = await this.loadUsers();
            return users.find((user) => user.role === 'admin')?.passwordHash;
        }
    };
})();
export { RemoteAccessService };
/** Fold one assignment into the persisted grant list (replacing that user's subset). */
function mergeGrants(grants, workspaceId, userIds, sessionIds, wholeProject = false) {
    const out = grants.map((grant) => ({ ...grant, sessionIds: [...grant.sessionIds] }));
    for (const userId of userIds) {
        const index = out.findIndex((grant) => grant.workspaceId === workspaceId && grant.userId === userId);
        const next = { workspaceId, userId, sessionIds: wholeProject ? [] : [...sessionIds], wholeProject };
        if (index >= 0)
            out[index] = next;
        else
            out.push(next);
    }
    return out;
}
//# sourceMappingURL=remote-service.js.map