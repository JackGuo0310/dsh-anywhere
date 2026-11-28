import type { Context } from '@deepseek-ai/cordis'
import { assertSafeConfig, type RemoteAccessConfig } from './config.js'
import { shutdownGateway } from './gateway/host.js'
import { RemoteAccessService } from './remote-service.js'

export { CONFIG_VERSION, assertSafeConfig, configSchema, migrateConfig } from './config.js'

/**
 * DSH Host plugin entry point. The gateway lifecycle is intentionally separate
 * from DSH's own webserver so it never exposes the original listener. `connection`
 * is not injected: the upstream entry URL is published by `webserver/entry-url`
 * (DSH 0.2.2-rc.2 and later) and only older hosts consult Connection for it.
 */
export const inject = ['configEditor', 'credentials', 'typertGateway']

export async function apply(ctx: Context, rawConfig: RemoteAccessConfig): Promise<void> {
  const config = assertSafeConfig(rawConfig)
  const service = new RemoteAccessService(ctx, config)
  // Disposal releases rather than stops: a configuration save remounts this plugin, and the
  // gateway must survive that so unrelated access modes keep their listeners and sessions.
  ctx.effect(() => () => service.release())
  if (config.enabled) await service.start()
  else await shutdownGateway()
}
