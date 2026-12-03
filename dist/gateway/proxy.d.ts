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
    /**
     * Inspect one client frame before it reaches the Host. `true` forwards it, a
     * string sends that frame back to the client instead, and `false` drops it.
     * A refused frame never tears down the transport: the Client multiplexes every
     * stream over one socket, so closing it would make the whole page reconnect (and
     * immediately resend the same frame) over and over.
     */
    onClientMessage?: (data: WebSocket.RawData) => boolean | string;
    /** Rewrite one Host frame; null drops it, undefined keeps it unchanged. */
    onUpstreamMessage?: (data: WebSocket.RawData) => WebSocket.RawData | string | null | undefined;
    /**
     * Report the first close this bridge sees, with the codes both hops used. A
     * reconnecting tab can only be diagnosed from which side closed and why.
     */
    onClose?: (info: {
        clientCode?: number;
        clientReason?: string;
        upstreamCode?: number;
        upstreamReason?: string;
    }) => void;
}
export declare function bridgeWebSocket(socket: Duplex, head: Buffer, req: IncomingMessage, target: RemoteAccessConfig['target'], upstreamCookie?: string, options?: WebSocketBridgeOptions): void;
//# sourceMappingURL=proxy.d.ts.map