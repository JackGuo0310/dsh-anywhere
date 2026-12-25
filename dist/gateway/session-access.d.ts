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
export declare function extractSessionIdsFromUrl(url: URL): Set<string>;
/** Unwrap the Typert ClientConnection envelope if present, else return the body as-is. */
export declare function clientConnectionArgs(body: unknown): Record<string, unknown> | null;
/** Recursively collect every session-like id in a JSON value. */
export declare function extractSessionIdsFromJson(value: unknown, out?: Set<string>, depth?: number): Set<string>;
/** Merge session ids from both the URL and a parsed JSON body. */
export declare function extractRequestSessionIds(url: URL, body: unknown): Set<string>;
/**
 * Recursively filter a parsed upstream JSON response for one user.
 * Objects that carry a non-visible sessionId are dropped; id arrays keep only
 * visible entries. A workspace view is dropped when the user may not see it
 * (no owned session and not its creator) instead of arriving as an empty
 * project in the sidebar. Pass-through for anything without session identity.
 */
export declare function filterJsonForUser(value: unknown, isVisible: (sessionId: string) => boolean, options?: {
    isWorkspaceVisible?: (workspace: WorkspaceLike) => boolean;
}, depth?: number): unknown;
/** Parse a JSON request body buffer (returns undefined when absent/unparseable). */
export declare function tryParseJsonBody(buffer: Buffer | undefined): unknown;
/** The subset of a DSH WorkspaceView the gateway needs for a visibility decision. */
export interface WorkspaceLike {
    workspaceId: string;
    sessionIds?: readonly string[];
}
/**
 * Workspace identity lives on `workspaceId`; session ids inside it are filtered
 * the same way everywhere. A workspace that survives but keeps no sessions is
 * a container the user can still open, so it is kept only when the workspace
 * itself is visible (created by the user or holding a visible session).
 */
export declare function filterWorkspaceView<T extends WorkspaceLike>(view: T, isSessionVisible: (sessionId: string) => boolean): T;
export interface MuxFilterOptions {
    isSessionVisible: (sessionId: string) => boolean;
    isWorkspaceVisible: (workspace: WorkspaceLike) => boolean;
    /** Report a project's current members, so whole-project shares can cover them. */
    onWorkspaceSessions?: (workspaceId: string, sessionIds: readonly string[]) => void;
}
/**
 * Rewrites Host-to-browser Remote mux frames so a subuser never receives a
 * session or workspace it does not own. The workspace feed is re-emitted as a
 * `replace` frame with the complete filtered state, which the protocol allows
 * and which also hides a workspace whose last visible session just moved away
 * (a bare `remove` would resurrect it on the client).
 */
export declare class MuxFilter {
    private readonly options;
    private readonly streams;
    constructor(options: MuxFilterOptions);
    /** Record the endpoint a client `open` message targets. */
    noteClientMessage(parsed: unknown): void;
    /** Forget a finished stream so long-lived connections do not accumulate state. */
    noteStreamEnd(parsed: unknown): void;
    /** Filter one Host frame; returns null when the whole frame must be dropped. */
    filterServerMessage(parsed: unknown): unknown | null;
    private applyWorkspaceFrame;
    private upsertEnvironment;
    private upsertWorkspace;
    private workspaceBaseline;
}
/** Session ids a client mux message mentions (for the open-time ownership check). */
export declare function muxMessageSessionIds(parsed: unknown): Set<string>;
//# sourceMappingURL=session-access.d.ts.map