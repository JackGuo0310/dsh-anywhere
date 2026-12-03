import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Duplex } from 'node:stream'
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib'
import { WebSocketServer, WebSocket } from 'ws'
import type { RemoteAccessConfig } from '../config.js'

const hopByHop = new Set(['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade'])

export interface ProxyOptions {
  /** Pre-read request body (used when the gateway inspected JSON for ownership). */
  requestBody?: Buffer
  /** Transform a parsed JSON upstream response before it reaches the browser. */
  mapJsonResponse?: (parsed: unknown) => unknown
}

const MAX_INSPECTED_JSON_BYTES = 10 * 1024 * 1024

/**
 * DSH compresses JSON responses when the browser advertises `accept-encoding`,
 * so an inspected body has to be decoded before it can be parsed and filtered.
 * Returns undefined for an encoding this gateway cannot decode, and the caller
 * must then fail closed instead of forwarding unfiltered data.
 */
function decodeBody(buffer: Buffer, encoding: string | string[] | undefined): Buffer | undefined {
  const value = String(Array.isArray(encoding) ? encoding[0] ?? '' : encoding ?? '').trim().toLowerCase()
  if (!value || value === 'identity') return buffer
  try {
    if (value === 'gzip' || value === 'x-gzip') return gunzipSync(buffer)
    if (value === 'deflate') return inflateSync(buffer)
    if (value === 'br') return brotliDecompressSync(buffer)
  } catch { return undefined }
  return undefined
}

export function proxyHttp(req: IncomingMessage, res: ServerResponse, target: RemoteAccessConfig['target'], maxRequestBodyBytes: number, upstreamCookie?: string, options?: ProxyOptions): void {
  const transport = target.protocol === 'https' ? httpsRequest : httpRequest
  const headers = { ...req.headers }
  const connectionTokens = typeof req.headers.connection === 'string' ? req.headers.connection.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean) : []
  for (const header of [...hopByHop, ...connectionTokens]) delete headers[header]
  delete headers.cookie
  delete headers.authorization
  delete headers['sec-fetch-site']
  delete headers['sec-fetch-mode']
  delete headers['sec-fetch-dest']
  delete headers['sec-fetch-user']
  if (upstreamCookie) headers.cookie = upstreamCookie
  delete headers.origin
  delete headers['x-csrf-token']
  delete headers['x-forwarded-for']
  delete headers['x-forwarded-host']
  delete headers['x-forwarded-proto']
  delete headers.forwarded
  headers.host = `${target.host}:${target.port}`
  if (options?.requestBody !== undefined) headers['content-length'] = String(options.requestBody.length)
  const upstream = transport({ hostname: target.host, port: target.port, protocol: `${target.protocol}:`, method: req.method, path: req.url, headers }, (upstreamRes) => {
    const responseHeaders: Record<string, string | string[] | undefined> = { ...(upstreamRes.headers as Record<string, string | string[] | undefined>) }
    delete responseHeaders['set-cookie']
    delete responseHeaders['access-control-allow-origin']
    delete responseHeaders['access-control-allow-credentials']
    delete responseHeaders['access-control-allow-headers']
    delete responseHeaders['access-control-allow-methods']
    delete responseHeaders['access-control-expose-headers']
    delete responseHeaders['access-control-max-age']
    delete responseHeaders['content-security-policy-report-only']
    delete responseHeaders['report-to']
    delete responseHeaders['reporting-endpoints']
    for (const header of hopByHop) delete responseHeaders[header]
    const location = responseHeaders.location
    if (typeof location === 'string') {
      // Keep upstream redirects inside the gateway: resolve them against the upstream
      // origin and emit only a same-origin path, so the browser never leaves the gateway.
      try {
        const upstreamOrigin = new URL(`${target.protocol}://${target.host}:${target.port}`).origin
        const resolved = new URL(location, `${upstreamOrigin}${req.url ?? '/'}`)
        if (resolved.origin !== upstreamOrigin || resolved.searchParams.has('token') || /[\u0000-\u001f\u007f]|%0[ad]/i.test(resolved.pathname)) delete responseHeaders.location
        else responseHeaders.location = resolved.pathname + resolved.search + resolved.hash
      } catch { delete responseHeaders.location }
    }
    for (const header of ['x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'cross-origin-opener-policy', 'cross-origin-resource-policy', 'cache-control']) delete responseHeaders[header]
    if (typeof location === 'string' && !responseHeaders.location && (upstreamRes.statusCode ?? 0) >= 300 && (upstreamRes.statusCode ?? 0) < 400) {
      res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Unsafe upstream redirect rejected.')
      upstreamRes.resume()
      return
    }
    const contentType = String(upstreamRes.headers['content-type'] ?? '')
    const shouldInspect = !!options?.mapJsonResponse && contentType.includes('application/json') && (upstreamRes.statusCode ?? 0) >= 200 && (upstreamRes.statusCode ?? 0) < 300
    if (!shouldInspect) {
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.statusMessage, responseHeaders)
      upstreamRes.pipe(res)
      return
    }
    // Buffer the JSON body so the gateway can filter it for this user.
    const chunks: Buffer[] = []
    let size = 0
    let overflow = false
    upstreamRes.on('data', (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > MAX_INSPECTED_JSON_BYTES) { overflow = true; upstreamRes.destroy(); return }
      chunks.push(buffer)
    })
    upstreamRes.on('end', () => {
      if (overflow) {
        if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ error: 'DSH upstream response is too large.' }))
        return
      }
      const rawBuffer = Buffer.concat(chunks)
      const decoded = decodeBody(rawBuffer, upstreamRes.headers['content-encoding'])
      if (decoded === undefined) {
        // Fail closed: a body this gateway cannot decode cannot be filtered, and
        // forwarding it would hand a subuser unfiltered data.
        if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ error: 'Unsupported upstream content encoding.' }))
        return
      }
      try {
        const parsed: unknown = JSON.parse(decoded.toString('utf8'))
        const mapped = options!.mapJsonResponse!(parsed)
        const body = JSON.stringify(mapped ?? parsed)
        delete responseHeaders['content-length']
        delete responseHeaders['content-encoding']
        res.writeHead(upstreamRes.statusCode ?? 200, upstreamRes.statusMessage, responseHeaders)
        res.end(body)
      } catch {
        // Not JSON despite its content type: forward the original bytes untouched.
        res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.statusMessage, responseHeaders)
        res.end(rawBuffer)
      }
    })
    upstreamRes.on('error', () => {
      if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: 'DSH upstream is unavailable.' }))
    })
  })
  const responseClosed = () => {
    if (!res.writableEnded) upstream.destroy()
  }
  res.once('close', responseClosed)
  upstream.setTimeout(30_000, () => upstream.destroy(new Error('DSH upstream timed out.')))
  upstream.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ error: 'DSH upstream is unavailable.' }))
  })
  if (options?.requestBody !== undefined) {
    upstream.end(options.requestBody)
    return
  }
  let requestBytes = 0
  let exceeded = false
  req.on('data', (chunk: Buffer | string) => {
    requestBytes += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk)
    if (requestBytes > maxRequestBodyBytes && !exceeded) {
      exceeded = true
      upstream.destroy()
      if (!res.headersSent) res.writeHead(413, { 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ error: 'Request body exceeds configured limit.' }))
      req.destroy()
    }
  })
  req.on('aborted', () => upstream.destroy())
  req.pipe(upstream)
}

export interface WebSocketBridgeOptions {
  /**
   * Inspect one client frame before it reaches the Host. `true` forwards it, a
   * string sends that frame back to the client instead, and `false` drops it.
   * A refused frame never tears down the transport: the Client multiplexes every
   * stream over one socket, so closing it would make the whole page reconnect (and
   * immediately resend the same frame) over and over.
   */
  onClientMessage?: (data: WebSocket.RawData) => boolean | string
  /** Rewrite one Host frame; null drops it, undefined keeps it unchanged. */
  onUpstreamMessage?: (data: WebSocket.RawData) => WebSocket.RawData | string | null | undefined
  /**
   * Report the first close this bridge sees, with the codes both hops used. A
   * reconnecting tab can only be diagnosed from which side closed and why.
   */
  onClose?: (info: { clientCode?: number, clientReason?: string, upstreamCode?: number, upstreamReason?: string }) => void
}

export function bridgeWebSocket(socket: Duplex, head: Buffer, req: IncomingMessage, target: RemoteAccessConfig['target'], upstreamCookie?: string, options: WebSocketBridgeOptions = {}): void {
  const upstreamUrl = `${target.protocol === 'https' ? 'wss' : 'ws'}://${target.host}:${target.port}${req.url ?? '/'}`
  const protocols = typeof req.headers['sec-websocket-protocol'] === 'string' ? req.headers['sec-websocket-protocol'].split(',').map((item) => item.trim()) : undefined
  const server = new WebSocketServer({ noServer: true, clientTracking: false, perMessageDeflate: false, maxPayload: 1024 * 1024 })
  server.handleUpgrade(req, socket, head, (client) => {
    const upstream = new WebSocket(upstreamUrl, protocols, { headers: { host: `${target.host}:${target.port}`, ...(upstreamCookie ? { cookie: upstreamCookie } : {}) } })
    const maxBufferedBytes = 8 * 1024 * 1024
    const closeUpstream = () => upstream.readyState === WebSocket.CONNECTING ? upstream.terminate() : upstream.close()
    const pending: Array<{ data: WebSocket.RawData; binary: boolean }> = []
    let pendingBytes = 0
    const maxPendingBytes = 1024 * 1024
    const connectTimeout = setTimeout(() => {
      if (upstream.readyState === WebSocket.CONNECTING) {
        upstream.terminate()
        client.close(1013, 'Upstream connection timed out')
      }
    }, 15_000)
    connectTimeout.unref()
    const reasonText = (reason: Buffer | string | undefined) => typeof reason === 'string' ? reason : reason ? Buffer.from(reason).toString('utf8') : undefined
    let clientClose: { code: number, reason?: string } | undefined
    let upstreamClose: { code: number, reason?: string } | undefined
    let reported = false
    const reportClose = () => {
      if (reported) return
      reported = true
      options.onClose?.({ clientCode: clientClose?.code, clientReason: clientClose?.reason, upstreamCode: upstreamClose?.code, upstreamReason: upstreamClose?.reason })
    }
    client.on('message', (data, isBinary) => {
      if (options.onClientMessage) {
        let decision: boolean | string = true
        try { decision = options.onClientMessage(data as WebSocket.RawData) } catch { decision = false }
        if (decision === false) return
        if (typeof decision === 'string') {
          if (client.readyState === WebSocket.OPEN) client.send(decision)
          return
        }
      }
      const message = { data, binary: isBinary }
      if (upstream.readyState === WebSocket.OPEN) {
        if (upstream.bufferedAmount > maxBufferedBytes) { client.close(1009, 'Upstream buffer limit exceeded'); closeUpstream(); return }
        upstream.send(message.data, { binary: message.binary })
      }
      else if (upstream.readyState === WebSocket.CONNECTING) {
        pendingBytes += typeof data === 'string' ? Buffer.byteLength(data) : data instanceof ArrayBuffer ? data.byteLength : Array.isArray(data) ? data.reduce((sum, chunk) => sum + chunk.length, 0) : data.length
        if (pendingBytes > maxPendingBytes) {
          client.close(1009, 'Pending message limit exceeded')
          closeUpstream()
          return
        }
        pending.push(message)
      }
    })
    upstream.on('open', () => {
      clearTimeout(connectTimeout)
      for (const message of pending) {
        if (upstream.bufferedAmount > maxBufferedBytes) { client.close(1009, 'Upstream buffer limit exceeded'); closeUpstream(); break }
        upstream.send(message.data, { binary: message.binary })
      }
      pending.length = 0
      pendingBytes = 0
    })
    client.on('close', (code, reason) => { clientClose = { code, reason: reasonText(reason) }; reportClose(); closeUpstream() })
    client.on('error', closeUpstream)
    upstream.on('message', (data, isBinary) => {
      if (client.readyState !== WebSocket.OPEN) return
      if (client.bufferedAmount > maxBufferedBytes) { client.close(1009, 'Client buffer limit exceeded'); closeUpstream(); return }
      let outbound: WebSocket.RawData | string = data
      if (options.onUpstreamMessage) {
        try {
          const rewritten = options.onUpstreamMessage(data as WebSocket.RawData)
          if (rewritten === null) return
          if (rewritten !== undefined) outbound = rewritten
        } catch { return }
      }
      client.send(outbound as WebSocket.RawData, { binary: typeof outbound === 'string' ? false : isBinary })
    })
    upstream.on('close', (code, reason) => {
      clearTimeout(connectTimeout)
      upstreamClose = { code, reason: reasonText(reason) }
      client.close()
      reportClose()
    })
    upstream.on('error', () => {
      clearTimeout(connectTimeout)
      upstreamClose ??= { code: 1006, reason: 'upstream error' }
      client.close(1011, 'Upstream unavailable')
      reportClose()
    })
  })
}
