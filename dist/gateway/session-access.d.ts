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
 * visible entries, and a container whose id array becomes empty is hidden
 * (workspaces that contain only other users' sessions). Pass-through for
 * anything without session identity.
 */
export declare function filterJsonForUser(value: unknown, isVisible: (sessionId: string) => boolean, depth?: number): unknown;
/** Parse a JSON request body buffer (returns undefined when absent/unparseable). */
export declare function tryParseJsonBody(buffer: Buffer | undefined): unknown;
//# sourceMappingURL=session-access.d.ts.map