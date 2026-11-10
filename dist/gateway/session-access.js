/**
 * Gateway-side session ownership checks.
 *
 * DSH RPC calls carry the agent session id in JSON bodies (including the
 * ClientConnection envelope `payload.args`) or occasionally in the URL query.
 * The gateway extracts every session id a request mentions, requires the
 * authenticated user to own each of them, and filters list responses so a
 * normal user never sees another user's sessions. Admins bypass both steps.
 */
/** Extract session ids from a URL (query params only). */
export function extractSessionIdsFromUrl(url) {
    const out = new Set();
    for (const key of ['sessionId', 'session', 'session_id', 'agentId', 'parentSessionId', 'childSessionId', 'workspaceFileScopeId']) {
        const value = url.searchParams.get(key);
        if (value)
            out.add(value);
    }
    return out;
}
/** Unwrap the Typert ClientConnection envelope if present, else return the body as-is. */
export function clientConnectionArgs(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        return null;
    const outer = body;
    if (outer.type === 'client-request' && typeof outer.method === 'string' && outer.method.includes('/')) {
        const payload = outer.payload;
        if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
            const args = payload.args;
            return args && typeof args === 'object' && !Array.isArray(args) ? args : null;
        }
    }
    return null;
}
const SESSION_KEYS = new Set(['sessionId', 'agentId', 'parentSessionId', 'childSessionId', 'workspaceFileScopeId']);
/** Recursively collect every session-like id in a JSON value. */
export function extractSessionIdsFromJson(value, out = new Set(), depth = 0) {
    if (depth > 8 || value === null || typeof value !== 'object')
        return out;
    if (depth === 0) {
        const args = clientConnectionArgs(value);
        if (args) {
            extractSessionIdsFromJson(args, out, depth + 1);
            return out;
        }
    }
    if (Array.isArray(value)) {
        for (const item of value)
            extractSessionIdsFromJson(item, out, depth + 1);
        return out;
    }
    const row = value;
    // Structured address: { kind:'session', sessionId } / { kind:'subagent', parentSessionId, ... }
    const address = row.address;
    if (address && typeof address === 'object' && !Array.isArray(address)) {
        const addr = address;
        if (typeof addr.sessionId === 'string')
            out.add(addr.sessionId);
        if (typeof addr.parentSessionId === 'string')
            out.add(addr.parentSessionId);
        if (typeof addr.childSessionId === 'string')
            out.add(addr.childSessionId);
    }
    for (const [key, child] of Object.entries(row)) {
        if (key === 'address')
            continue;
        if (SESSION_KEYS.has(key)) {
            if (typeof child === 'string' && child)
                out.add(child);
            continue;
        }
        extractSessionIdsFromJson(child, out, depth + 1);
    }
    return out;
}
/** Merge session ids from both the URL and a parsed JSON body. */
export function extractRequestSessionIds(url, body) {
    const fromUrl = extractSessionIdsFromUrl(url);
    return body === undefined ? fromUrl : new Set([...fromUrl, ...extractSessionIdsFromJson(body)]);
}
const REMOVED = Symbol('removed');
/**
 * Recursively filter a parsed upstream JSON response for one user.
 * Objects that carry a non-visible sessionId are dropped; id arrays keep only
 * visible entries, and a container whose id array becomes empty is hidden
 * (workspaces that contain only other users' sessions). Pass-through for
 * anything without session identity.
 */
export function filterJsonForUser(value, isVisible, depth = 0) {
    const filtered = filterValue(value, isVisible, depth);
    return filtered === REMOVED ? undefined : filtered;
}
function filterValue(value, isVisible, depth) {
    if (depth > 10 || value === null || typeof value !== 'object')
        return value;
    if (Array.isArray(value)) {
        const out = [];
        for (const item of value) {
            const kept = filterValue(item, isVisible, depth + 1);
            if (kept !== REMOVED)
                out.push(kept);
        }
        return out;
    }
    const row = value;
    if (typeof row.sessionId === 'string' && row.sessionId && !isVisible(row.sessionId))
        return REMOVED;
    if (typeof row.agentId === 'string' && row.agentId && !isVisible(row.agentId))
        return REMOVED;
    const out = {};
    let containerIdArrayEmptied = false;
    for (const [key, child] of Object.entries(row)) {
        if ((key === 'sessionIds' || key === 'archivedSessionIds') && Array.isArray(child)) {
            const ids = child.filter((item) => typeof item === 'string');
            const kept = ids.filter((id) => isVisible(id));
            if (ids.length > 0 && kept.length === 0 && depth < 10) {
                // A workspace whose sessions are all someone else's is itself hidden,
                // but only when the object actually looks like a workspace (has a
                // workspaceId or path or title); otherwise just empty the array.
                if (typeof row.workspaceId === 'string' || typeof row.path === 'string' || typeof row.title === 'string' || typeof row.name === 'string') {
                    containerIdArrayEmptied = true;
                    break;
                }
            }
            out[key] = kept;
            continue;
        }
        const kept = filterValue(child, isVisible, depth + 1);
        if (kept !== REMOVED)
            out[key] = kept;
    }
    return containerIdArrayEmptied ? REMOVED : out;
}
/** Parse a JSON request body buffer (returns undefined when absent/unparseable). */
export function tryParseJsonBody(buffer) {
    if (!buffer || buffer.length === 0)
        return undefined;
    try {
        return JSON.parse(buffer.toString('utf8'));
    }
    catch {
        return undefined;
    }
}
//# sourceMappingURL=session-access.js.map