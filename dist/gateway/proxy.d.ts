import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket } from 'ws';
import type { RemoteAccessConfig } from '../config.js';
export interface ProxyOptions {
    /** Pre-read request body (used when the gateway inspected JSON for ownership). */
    requestBody?: Buffer;
    /** Transform a parsed JSON upstream response before it reaches the browser. */
    mapJsonResponse?: (parsed: unknown) => unknown;
}
export declare function proxyHttp(req: IncomingMessage, res: ServerResponse, target: RemoteAccessConfig['target'], maxRequestBodyBytes: number, upstreamCookie?: string, options?: ProxyOptions): void;
export interface WebSocketBridgeOptions {
    /** Inspect one client frame; false closes the socket (ownership violation). */
    onClientMessage?: (data: WebSocket.RawData) => boolean;
    /** Rewrite one Host frame; null drops it, undefined keeps it unchanged. */
    onUpstreamMessage?: (data: WebSocket.RawData) => WebSocket.RawData | string | null | undefined;
}
export declare function bridgeWebSocket(socket: Duplex, head: Buffer, req: IncomingMessage, target: RemoteAccessConfig['target'], upstreamCookie?: string, options?: WebSocketBridgeOptions): void;
//# sourceMappingURL=proxy.d.ts.map