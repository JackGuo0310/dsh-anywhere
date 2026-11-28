import type { Context } from '@deepseek-ai/cordis';
import { type RemoteAccessConfig } from './config.js';
export { CONFIG_VERSION, assertSafeConfig, configSchema, migrateConfig } from './config.js';
/**
 * DSH Host plugin entry point. The gateway lifecycle is intentionally separate
 * from DSH's own webserver so it never exposes the original listener. `connection`
 * is not injected: the upstream entry URL is published by `webserver/entry-url`
 * (DSH 0.2.2-rc.2 and later) and only older hosts consult Connection for it.
 */
export declare const inject: string[];
export declare function apply(ctx: Context, rawConfig: RemoteAccessConfig): Promise<void>;
//# sourceMappingURL=index.d.ts.map