import type { RemoteAccessConfig } from '../config.js'
import type { TunnelProvider } from './types.js'

/**
 * One tunnel per host process. A configuration save disposes and re-applies this plugin, and
 * the tunnel must survive that the same way the gateway does: otherwise every save kills the
 * managed frpc — or leaves it half-alive after the child was already re-spawned.
 */
export const tunnelTiming = {
  /** How long a disposal waits for the matching re-apply before frpc is really stopped. */
  releaseGraceMs: 1_000,
}

interface HostedTunnel {
  key: string
  provider: TunnelProvider
}

let hosted: HostedTunnel | undefined
let pendingStop: NodeJS.Timeout | undefined

/** Everything that decides what the child process runs; a different key needs a fresh child. */
export function tunnelKey(config: RemoteAccessConfig): string {
  return JSON.stringify({
    enabled: config.tunnelEnabled,
    port: config.listenPort,
    frp: config.frp ?? null,
    custom: config.customCommandEnabled ? config.customCommand ?? null : null,
  })
}

export function hostedTunnel(): TunnelProvider | undefined { return hosted?.provider }

/**
 * Re-adopt the tunnel that already serves this configuration, or build the next one. A re-apply
 * cancels any stop its preceding disposal had scheduled.
 */
export async function adoptTunnel(key: string, create: () => Promise<TunnelProvider | undefined>): Promise<TunnelProvider | undefined> {
  cancelPendingStop()
  if (hosted?.key === key) return hosted.provider
  if (hosted) {
    const previous = hosted.provider
    hosted = undefined
    await previous.stop().catch(() => undefined)
  }
  const provider = await create()
  hosted = provider ? { key, provider } : undefined
  return provider
}

/** The plugin was disposed: keep the child for a moment so an immediate re-apply re-adopts it. */
export function releaseTunnel(): void {
  if (!hosted || pendingStop) return
  pendingStop = setTimeout(() => {
    pendingStop = undefined
    void shutdownTunnel()
  }, tunnelTiming.releaseGraceMs)
  pendingStop.unref?.()
}

/** Stop the managed child now: the tunnel is switched off, or the plugin really went away. */
export async function shutdownTunnel(): Promise<void> {
  cancelPendingStop()
  const current = hosted
  hosted = undefined
  await current?.provider.stop().catch(() => undefined)
}

function cancelPendingStop(): void {
  if (!pendingStop) return
  clearTimeout(pendingStop)
  pendingStop = undefined
}
