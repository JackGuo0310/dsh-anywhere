import type { RemoteAccessConfig } from '../config.js';
import type { TunnelProvider } from './types.js';
/**
 * One tunnel per host process. A configuration save disposes and re-applies this plugin, and
 * the tunnel must survive that the same way the gateway does: otherwise every save kills the
 * managed frpc — or leaves it half-alive after the child was already re-spawned.
 */
export declare const tunnelTiming: {
    /** How long a disposal waits for the matching re-apply before frpc is really stopped. */
    releaseGraceMs: number;
};
/** Everything that decides what the child process runs; a different key needs a fresh child. */
export declare function tunnelKey(config: RemoteAccessConfig): string;
export declare function hostedTunnel(): TunnelProvider | undefined;
/**
 * Re-adopt the tunnel that already serves this configuration, or build the next one. A re-apply
 * cancels any stop its preceding disposal had scheduled.
 */
export declare function adoptTunnel(key: string, create: () => Promise<TunnelProvider | undefined>): Promise<TunnelProvider | undefined>;
/** The plugin was disposed: keep the child for a moment so an immediate re-apply re-adopts it. */
export declare function releaseTunnel(): void;
/** Stop the managed child now: the tunnel is switched off, or the plugin really went away. */
export declare function shutdownTunnel(): Promise<void>;
//# sourceMappingURL=host.d.ts.map