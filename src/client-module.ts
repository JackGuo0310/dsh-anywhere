import { dictionaries, localeNamespace } from './locale.generated.js'
import { pluginVersion } from './version.generated.js'

const packageId = '@dsh-community/dsh-remote-access'
const sectionId = 'dsh-remote-access'
const remoteNamespace = 'dshRemoteAccess'

type HostCall = (method: string, args?: unknown) => Promise<unknown>
type Translator = (key: string) => string
type RemoteCallResult = { ok: boolean, value?: unknown, error?: { message?: string } }
type Feedback = { tone: 'success' | 'error', message: string } | undefined
type ClientContext = {
  effect: (effect: () => void | (() => void)) => void
  slots: { inject: (slot: string, factory: () => (() => void) | void) => (() => void) | void, register: (options: { name: string, id: string, order?: number, label?: () => string, inject?: () => unknown }, component: unknown) => (() => void) | void }
  locale: { register: { (namespace: string, dictionaries: Record<string, Record<string, string>>): (() => void) | void, (namespace: string, locale: string, dict: Record<string, string>): (() => void) | void }, bind: (namespace: string) => Translator }
  connection: { rpc: { call: (channel: string, endpoint: string, payload: { args: unknown }, signal?: AbortSignal) => Promise<RemoteCallResult> } }
}
type ReactLike = { createElement: (type: string | ((props: any) => unknown), props?: Record<string, unknown> | null, ...children: unknown[]) => unknown, useCallback: <T>(callback: T, dependencies: unknown[]) => T, useEffect: (effect: () => void | (() => void), dependencies: unknown[]) => void, useState: <T>(initial: T) => [T, (value: T | ((previous: T) => T)) => void] }
type FormState = Record<string, string | boolean>

const defaults: FormState = {
  enabled: false, local: true, lan: false, tailscale: false, tunnelEnabled: false, listenPort: '4173', targetHost: '127.0.0.1', targetPort: '3080', targetProtocol: 'http', publicBaseUrl: '', trustedProxyCidrs: '', sessionTtlMinutes: '1440', maxRequestBodyBytes: '52428800', adminPasswordSecretRef: 'DSH_REMOTE_ADMIN_HASH', tunnelProvider: 'none', frpExecutablePath: '', frpServerAddress: '', frpServerPort: '7000', frpAuthMethod: 'token', frpTokenSecretRef: 'DSH_REMOTE_FRP_TOKEN', frpToken: '', frpStcpSecretRef: 'DSH_REMOTE_FRP_STCP_SECRET', frpStcpSecret: '', frpTransport: 'https', frpCustomDomain: '', frpTlsEnabled: true, frpStartWithDsh: false, customCommand: '', customArgs: '',
}

/**
 * The settings page reuses the DSH settings design language instead of inventing
 * its own: 18/600 page heading, 13px tertiary intro, 14/22 rows divided by
 * hairline borders, 34px inputs and 36px buttons, and the native switch
 * geometry. Only layout lives here; every color, radius and focus ring comes
 * from the `--dsw-*` design tokens so light and dark mode stay native.
 */
const css = `
.dra-page{max-width:760px;display:flex;flex-direction:column;color:var(--dsw-alias-label-primary)}
.dra-heading{margin:0;font-size:18px;font-weight:600;line-height:26px}
.dra-headingRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.dra-intro{margin:6px 0 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.dra-note{margin:12px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dra-group{display:flex;flex-direction:column;margin-top:26px}
.dra-groupTitle{margin:0 0 2px;font-size:15px;font-weight:600;line-height:22px}
.dra-groupDesc{margin:2px 0 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dra-group>*{border-bottom:.5px solid var(--dsw-alias-border-l2)}
.dra-group>:last-child{border-bottom:0}
.dra-row{display:flex;align-items:center;gap:8px;padding:16px 0}
.dra-rowText{display:flex;flex-direction:column;flex:1;gap:4px;min-width:0;padding-right:24px}
.dra-title{font-size:14px;font-weight:400;line-height:22px;color:var(--dsw-alias-label-primary)}
.dra-desc{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.dra-control{display:inline-flex;align-items:center;gap:8px;flex:0 0 auto}
.dra-value{font-size:14px;line-height:22px;color:var(--dsw-alias-label-secondary);text-align:right;overflow-wrap:anywhere}
.dra-tag{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;line-height:17px;font-weight:500;white-space:nowrap;border:.5px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-tertiary)}
.dra-tag[data-tone=success]{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent);color:var(--dsw-alias-state-success-primary)}
.dra-tag[data-tone=warn]{border-color:transparent;background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);color:var(--dsw-alias-state-warn-primary)}
.dra-switch{box-sizing:border-box;position:relative;flex:0 0 auto;width:36px;height:20px;padding:2px;border:0;border-radius:999px;background:var(--dsw-alias-border-l3);cursor:pointer}
.dra-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary)}
.dra-switch:disabled{cursor:default;opacity:.5}
.dra-switch:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dra-thumb{display:block;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-primary-foreground);transition:transform .12s ease}
.dra-switch[aria-checked=false] .dra-thumb{background:var(--dsw-alias-switch-thumb)}
.dra-switch[aria-checked=true] .dra-thumb{transform:translate(16px)}
.dra-field{display:flex;flex-direction:column;gap:6px;padding:12px 0}
.dra-label{font-size:13px;font-weight:500;line-height:1.5;color:var(--dsw-alias-label-primary)}
.dra-input{box-sizing:border-box;width:100%;height:34px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l4);border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-3);font:inherit;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary)}
.dra-input:disabled{opacity:.5;cursor:not-allowed}
.dra-input:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:1px}
textarea.dra-input{height:auto;min-height:76px;padding:8px 12px;resize:vertical;font-family:inherit}
select.dra-input{appearance:auto}
.dra-inputSm{width:170px}
.dra-hint{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.dra-hint[data-tone=warn]{color:var(--dsw-alias-state-warn-primary)}
.dra-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:16px 0}
.dra-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;height:36px;padding:0 14px;border:none;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:14px;line-height:22px;cursor:pointer}
.dra-btn:disabled{cursor:not-allowed;opacity:.4}
.dra-btn:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}
.dra-btnPrimary{background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}
.dra-btnOutline{box-shadow:inset 0 0 0 .5px var(--dsw-alias-border-l3)}
.dra-btnSm{height:28px;padding:0 10px;border-radius:var(--dsw-radius-sm);font-size:12px;line-height:18px}
@media(hover:hover){.dra-btnPrimary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}.dra-btn:not(.dra-btnPrimary):hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}}
.dra-btn:active:not(:disabled){background:var(--dsw-alias-interactive-bg-active)}
.dra-status{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary)}
.dra-status[data-tone=success]{color:var(--dsw-alias-state-success-primary)}
.dra-status[data-tone=error]{color:var(--dsw-alias-state-error-primary)}
.dra-empty{margin:0;padding:16px 0;font-size:13px;line-height:20px;color:var(--dsw-alias-label-tertiary)}
.dra-row input[type=checkbox]{width:16px;height:16px;flex:none;accent-color:var(--dsw-alias-brand-primary)}\n.dra-owner{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
`

function objectOf(value: unknown): Record<string, any> { return value && typeof value === 'object' ? value as Record<string, any> : {} }
function text(value: unknown, fallback = ''): string { return typeof value === 'string' ? value : fallback }
function validateForm(form: FormState, administratorConfigured: boolean, t: Translator): string | undefined {
  const portKeys = ['listenPort', 'targetPort', ...(form.tunnelProvider === 'frp' ? ['frpServerPort'] : [])]
  if (portKeys.some((key) => !Number.isInteger(Number(form[key])) || Number(form[key]) < 1 || Number(form[key]) > 65535)) return t('invalidPort')
  const ttl = Number(form.sessionTtlMinutes)
  if (!Number.isInteger(ttl) || ttl < 5 || ttl > 43200) return t('invalidSessionTtl')
  const body = Number(form.maxRequestBodyBytes)
  if (!Number.isInteger(body) || body < 1024 || body > 1073741824) return t('invalidBodyLimit')
  if (!String(form.targetHost).trim()) return t('hostRequired')
  if (!administratorConfigured) return t('passwordFirst')
  if (!(form.local || form.lan || form.tailscale || form.tunnelEnabled)) return t('accessModeRequired')
  if (form.tunnelEnabled && !form.local) return t('tunnelNeedsLocal')
  if (form.tunnelEnabled && !String(form.publicBaseUrl).startsWith('https://')) return t('publicUrlHttpsRequired')
  if (form.tunnelEnabled && form.tunnelProvider === 'none') return t('tunnelProviderRequired')
  if (form.tunnelProvider === 'frp' && (!form.frpExecutablePath || !form.frpServerAddress)) return t('frpRequired')
  if (form.tunnelProvider === 'frp' && form.frpAuthMethod === 'token' && !form.frpTokenSecretRef) return t('frpTokenRefRequired')
  if (form.tunnelProvider === 'frp' && form.frpTransport !== 'stcp' && !form.frpCustomDomain) return t('frpDomainRequired')
  if (form.tunnelProvider === 'frp' && form.frpTransport === 'stcp' && !form.frpStcpSecretRef) return t('stcpRefRequired')
  if (form.tunnelProvider === 'custom' && !String(form.customCommand).trim()) return t('customCommandRequired')
  return undefined
}

type Identity = { username: string, role: 'admin' | 'user', csrfToken: string }

function SettingsSection({ t, call, React }: { t: Translator, call: HostCall, React: ReactLike }) {
  const h = React.createElement
  const [status, setStatus] = React.useState<Record<string, any>>({})
  const [form, setForm] = React.useState<FormState>({ ...defaults })
  const [busy, setBusy] = React.useState('')
  const [feedback, setFeedback] = React.useState<Feedback>(undefined)
  const [feedbackArea, setFeedbackArea] = React.useState<string>('overview')
  const [currentPassword, setCurrentPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  // undefined = still asking the gateway who this browser is; 'local' = opened on the
  // loopback DSH port directly, where the whole process belongs to one operator.
  const [identity, setIdentity] = React.useState<Identity | 'local' | undefined>(undefined)
  React.useEffect(() => {
    void (async () => {
      try {
        const response = await fetch('/_dsh_remote/session', { credentials: 'same-origin' })
        if (!response.ok) { setIdentity('local'); return }
        const body = objectOf(await response.json())
        const user = objectOf(body.user)
        setIdentity({ username: text(user.username, 'admin'), role: user.role === 'user' ? 'user' : 'admin', csrfToken: text(body.csrfToken) })
      } catch { setIdentity('local') }
    })()
  }, [])
  const isAdmin = identity === 'local' || (!!identity && identity.role === 'admin')
  const logout = React.useCallback(async () => {
    setFeedbackArea('account'); setBusy('logout'); setFeedback(undefined)
    try {
      let csrfToken = identity && identity !== 'local' ? identity.csrfToken : ''
      // A local operator has no gateway cookie, so sign-out only exists behind the gateway.
      if (!csrfToken) {
        const session = await fetch('/_dsh_remote/session', { credentials: 'same-origin' })
        if (session.ok) csrfToken = text(objectOf(await session.json()).csrfToken)
      }
      if (!csrfToken) { setFeedback({ tone: 'error', message: t('logoutUnavailable') }); return }
      const response = await fetch('/_dsh_remote/logout', { method: 'POST', credentials: 'same-origin', headers: { 'x-csrf-token': csrfToken } })
      if (response.ok) { window.location.replace('/_dsh_remote/login'); return }
      setFeedback({ tone: 'error', message: t('logoutUnavailable') })
    } catch { setFeedback({ tone: 'error', message: t('logoutUnavailable') }) } finally { setBusy('') }
  }, [identity, t])
  const set = (key: string, value: string | boolean) => setForm((previous) => ({ ...previous, [key]: value }))
  const populate = (value: Record<string, any>) => {
    const c = objectOf(value.configured), target = objectOf(c.target), frp = objectOf(c.frp), command = objectOf(c.customCommand), listeners = objectOf(c.listeners)
    setStatus(value)
    setForm((previous) => ({ ...previous, enabled: c.enabled === true, local: listeners.local === true, lan: listeners.lan === true, tailscale: listeners.tailscale === true, tunnelEnabled: c.tunnelEnabled === true, listenPort: String(c.listenPort ?? 4173), targetHost: text(target.host, '127.0.0.1'), targetPort: String(target.port ?? 3080), targetProtocol: text(target.protocol, 'http'), publicBaseUrl: text(c.publicBaseUrl), trustedProxyCidrs: Array.isArray(c.trustedProxyCidrs) ? c.trustedProxyCidrs.join('\n') : '', sessionTtlMinutes: String(c.sessionTtlMinutes ?? 1440), maxRequestBodyBytes: String(c.maxRequestBodyBytes ?? 52428800), adminPasswordSecretRef: text(c.adminPasswordSecretRef, 'DSH_REMOTE_ADMIN_HASH'), tunnelProvider: c.frp ? 'frp' : c.customCommandEnabled ? 'custom' : 'none', frpExecutablePath: text(frp.executablePath), frpServerAddress: text(frp.serverAddress), frpServerPort: String(frp.serverPort ?? 7000), frpAuthMethod: text(frp.authMethod, 'token'), frpTokenSecretRef: text(frp.tokenSecretRef, 'DSH_REMOTE_FRP_TOKEN'), frpStcpSecretRef: text(frp.stcpSecretRef, 'DSH_REMOTE_FRP_STCP_SECRET'), frpTransport: text(frp.transport, 'https'), frpCustomDomain: text(frp.customDomain), frpTlsEnabled: frp.tlsEnabled !== false, frpStartWithDsh: frp.startWithDsh === true, customCommand: text(command.command), customArgs: Array.isArray(command.args) ? command.args.join('\n') : '' }))
  }
  const invoke = React.useCallback(async (method: string) => { setFeedbackArea(method === 'discoverNetwork' ? 'lan' : method === 'detectTailscale' ? 'tailscale' : 'overview'); setBusy(method); setFeedback(undefined); try { const value = objectOf(await call(method)); if (method === 'status') populate(value); else if (method === 'discoverNetwork') { const addresses = Array.isArray(value.lanIpv4) ? value.lanIpv4.join('、') : ''; setFeedback({ tone: 'success', message: addresses ? `${t('lanFound')} ${addresses}:${String(value.gatewayPort ?? '')}` : t('lanNotFound') }) } else if (method === 'detectTailscale') { const details = [value.magicDnsName, ...(value.ipv4 ?? []), ...(value.ipv6 ?? [])].filter(Boolean).join(' · '); setFeedback({ tone: value.connected ? 'success' : 'error', message: value.installed === false ? t('tailscaleNotInstalled') : value.connected === false ? t('tailscaleDisconnected') : `${t('tailscaleFound')} ${details}` }) } else { setFeedback({ tone: 'success', message: t(method === 'revokeAllSessions' ? 'sessionsRevoked' : method === 'restartTunnel' ? 'tunnelRestarted' : 'tunnelStarted') }) } } catch (error) { setFeedback({ tone: 'error', message: error instanceof Error ? error.message : String(error) }) } finally { setBusy('') } }, [call, t])
  React.useEffect(() => { if (isAdmin) void invoke('status') }, [invoke, isAdmin])
  const save = React.useCallback(async () => { setFeedbackArea('save'); const validationError = validateForm(form, !!status.administratorConfigured, t); if (validationError) { setFeedback({ tone: 'error', message: validationError }); return } setBusy('saveConfig'); setFeedback(undefined); try { const tunnelProvider = String(form.tunnelProvider); const frp = tunnelProvider === 'frp' ? { executablePath: form.frpExecutablePath, serverAddress: form.frpServerAddress, serverPort: Number(form.frpServerPort), authMethod: form.frpAuthMethod, tokenSecretRef: form.frpAuthMethod === 'token' ? form.frpTokenSecretRef : undefined, stcpSecretRef: form.frpTransport === 'stcp' ? form.frpStcpSecretRef : undefined, transport: form.frpTransport, customDomain: form.frpTransport === 'stcp' ? undefined : form.frpCustomDomain, tlsEnabled: form.frpTlsEnabled, startWithDsh: form.frpStartWithDsh } : undefined; const config = { enabled: form.enabled, listeners: { local: form.local === true, lan: form.lan === true, tailscale: form.tailscale === true }, tunnelEnabled: form.tunnelEnabled === true, listenPort: Number(form.listenPort), target: { host: form.targetHost, port: Number(form.targetPort), protocol: form.targetProtocol }, publicBaseUrl: form.publicBaseUrl || undefined, trustedProxyCidrs: String(form.trustedProxyCidrs).split(/\r?\n|,/).map((v) => v.trim()).filter(Boolean), sessionTtlMinutes: Number(form.sessionTtlMinutes), maxRequestBodyBytes: Number(form.maxRequestBodyBytes), adminPasswordSecretRef: form.adminPasswordSecretRef, frp, customCommandEnabled: tunnelProvider === 'custom', customCommand: tunnelProvider === 'custom' ? { command: form.customCommand, args: String(form.customArgs).split(/\r?\n/).filter(Boolean) } : undefined }; await call('saveCommonConfig', { request: { config, secrets: { frpToken: form.frpToken, stcpSecret: form.frpStcpSecret } } }); setFeedback({ tone: 'success', message: t('configurationSaved') }); try { populate(objectOf(await call('status'))) } catch { setStatus((previous) => ({ ...previous, configured: config, running: config.enabled })) } } catch (error) { setFeedback({ tone: 'error', message: error instanceof Error ? error.message : String(error) }) } finally { setBusy('') } }, [call, form, status.administratorConfigured, t])
  const changePassword = React.useCallback(async () => { if (newPassword.length < 10 || newPassword !== confirmPassword) { setFeedbackArea('password'); setFeedback({ tone: 'error', message: t(newPassword.length < 10 ? 'passwordTooShort' : 'passwordMismatch') }); return } setFeedbackArea('password'); setBusy('password'); setFeedback(undefined); try { await call('changePassword', { request: { currentPassword, newPassword } }); setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setFeedback({ tone: 'success', message: t(status.administratorConfigured ? 'passwordChanged' : 'passwordInitialized') }); populate(objectOf(await call('status'))) } catch (error) { setFeedback({ tone: 'error', message: error instanceof Error ? error.message : String(error) }) } finally { setBusy('') } }, [call, confirmPassword, currentPassword, newPassword, status.administratorConfigured, t])

  // --- native building blocks -------------------------------------------------
  const areaFeedback = (area: string) => feedback && feedbackArea === area
    ? h('p', { className: 'dra-status', 'data-tone': feedback.tone, role: feedback.tone === 'error' ? 'alert' : 'status', key: `fb-${area}` }, feedback.message)
    : null
  const button = (label: string, onClick: () => void, options: { primary?: boolean, outline?: boolean, small?: boolean, disabled?: boolean, key?: string } = {}) => h('button', {
    type: 'button', key: options.key ?? label,
    className: `dra-btn${options.primary ? ' dra-btnPrimary' : ''}${options.outline ? ' dra-btnOutline' : ''}${options.small ? ' dra-btnSm' : ''}`,
    disabled: options.disabled ?? !!busy,
    onClick,
  }, t(label))
  const tag = (value: string, tone?: 'success' | 'warn') => h('span', { className: 'dra-tag', 'data-tone': tone, key: value }, value)
  const row = (label: string, description: unknown, control: unknown, key = label) => h('div', { className: 'dra-row', key },
    h('div', { className: 'dra-rowText' }, h('span', { className: 'dra-title' }, t(label)), description ? h('p', { className: 'dra-desc' }, description as any) : null),
    control ? h('div', { className: 'dra-control' }, control as any) : null)
  const switchControl = (key: string, label: string, extra?: unknown) => h('div', { className: 'dra-control' },
    extra ? extra as any : null,
    h('button', {
      type: 'button', role: 'switch', 'aria-checked': form[key] === true, 'aria-label': t(label),
      className: 'dra-switch', disabled: !!busy,
      onClick: () => set(key, form[key] !== true),
    }, h('span', { className: 'dra-thumb' })))
  const field = (key: string, label: string, options: { type?: string, hint?: string, placeholder?: string } = {}) => h('div', { className: 'dra-field', key },
    h('label', { className: 'dra-label', htmlFor: `dra-${key}` }, t(label)),
    h('input', {
      id: `dra-${key}`, className: 'dra-input', type: options.type ?? 'text', placeholder: options.placeholder,
      value: String(form[key] ?? ''), disabled: !!busy,
      onWheel: options.type === 'number' ? (e: any) => e.currentTarget.blur() : undefined,
      onChange: (e: any) => set(key, e.target.value),
    }),
    options.hint ? h('p', { className: 'dra-hint' }, t(options.hint)) : null)
  const selectField = (key: string, label: string, options: Array<[string, string]>) => h('div', { className: 'dra-field', key },
    h('label', { className: 'dra-label', htmlFor: `dra-${key}` }, t(label)),
    h('select', { id: `dra-${key}`, className: 'dra-input', value: String(form[key] ?? ''), disabled: !!busy, onChange: (e: any) => set(key, e.target.value) },
      ...options.map(([value, labelKey]) => h('option', { value, key: value }, t(labelKey)))))
  const textArea = (key: string, label: string) => h('div', { className: 'dra-field', key },
    h('label', { className: 'dra-label', htmlFor: `dra-${key}` }, t(label)),
    h('textarea', { id: `dra-${key}`, className: 'dra-input', value: String(form[key] ?? ''), disabled: !!busy, onChange: (e: any) => set(key, e.target.value) }))
  const passwordInput = (value: string, onChange: (next: string) => void, id: string) => h('input', {
    id, className: 'dra-input', type: 'password', autoComplete: 'new-password',
    value, disabled: !!busy, onChange: (e: any) => onChange(e.target.value),
  })

  // --- live listener state ----------------------------------------------------
  const liveAddresses: string[] = Array.isArray(status.addresses) ? status.addresses : []
  const isTailscale = (address: string) => { const [first, second] = address.split('.').map(Number); return first === 100 && second >= 64 && second <= 127 }
  const addressesFor = (kind: 'local' | 'lan' | 'tailscale') => liveAddresses.filter((address) => kind === 'local' ? address === '127.0.0.1' : kind === 'tailscale' ? isTailscale(address) : address !== '127.0.0.1' && !isTailscale(address))
  const modeHint = (kind: 'local' | 'lan' | 'tailscale', on: boolean) => {
    const found = addressesFor(kind)
    if (!on) return t('modeDisabled')
    if (!status.running) return t('notRunning')
    if (!found.length) return t(kind === 'tailscale' ? 'noTailscaleAddress' : 'noLanAddress')
    return `${t('boundTo')} ${found.map((address) => `${address}:${String(form.listenPort)}`).join('、')}`
  }
  const tunnel = objectOf(status.tunnel)
  const tunnelLabel = () => {
    if (!status.tunnel) return t('notConfigured')
    const state = String(tunnel.state ?? '')
    if (state === 'running') return t('tunnelRunning')
    if (state === 'starting') return t('tunnelStarting')
    if (state === 'stopped') return t('tunnelStopped')
    if (state === 'failed') return t('tunnelFailed')
    return state || String(tunnel.id ?? '')
  }
  const identityName = identity === 'local' ? t('localOperator') : identity ? `${identity.username} · ${identity.role === 'admin' ? t('roleAdmin') : t('roleUser')}` : ''
  const accountGroup = h('section', { className: 'dra-group', key: 'account' },
    h('h3', { className: 'dra-groupTitle' }, t('accountTitle')),
    row('signedInAs', null, h('span', { className: 'dra-value' }, identityName)),
    h('div', { className: 'dra-actions', key: 'account-actions' },
      identity === 'local' ? null : button('logout', () => void logout(), { outline: true }),
      areaFeedback('account')))

  // Identity is still loading: render nothing actionable so a subuser never sees
  // the administrator controls for a frame.
  if (identity === undefined) return h('main', { className: 'dra-page' }, h('p', { className: 'dra-intro' }, t('working')))

  // A subuser has nothing to configure here: every setting below belongs to the
  // administrator, so the page shows only the account row and sign-out.
  if (!isAdmin) return h('main', { className: 'dra-page' },
    h('div', { className: 'dra-headingRow' },
      h('h2', { className: 'dra-heading' }, t('title')),
      h('span', { className: 'dra-tag', title: `@dsh-community/dsh-remote-access v${pluginVersion}` }, `v${pluginVersion}`)),
    h('p', { className: 'dra-intro' }, t('subuserNote')),
    accountGroup)

  return h('main', { className: 'dra-page' },
    h('div', { className: 'dra-headingRow' },
      h('h2', { className: 'dra-heading' }, t('title')),
      h('span', { className: 'dra-tag', title: `@dsh-community/dsh-remote-access v${pluginVersion}` }, `v${pluginVersion}`)),
    h('p', { className: 'dra-intro' }, t('summary')),
    h('p', { className: 'dra-note' }, t('safetyBody')),

    // Status
    h('section', { className: 'dra-group', key: 'status' },
      h('h3', { className: 'dra-groupTitle' }, t('overviewTitle')),
      row('gatewayRunning', null, status.running ? tag(t('yes'), 'success') : tag(t('no'))),
      row('administratorReady', null, status.administratorConfigured ? tag(t('yes'), 'success') : tag(t('no'), 'warn')),
      row('listenAddress', null, h('span', { className: 'dra-value' }, status.bound?.length ? status.bound.join(' · ') : t('notRunning'))),
      row('tunnelState', null, h('span', { className: 'dra-value' }, tunnelLabel())),
      h('div', { className: 'dra-actions', key: 'status-actions' }, button('refreshStatus', () => void invoke('status'), { outline: true }), areaFeedback('overview'))),

    // Access configuration
    h('section', { className: 'dra-group', key: 'configuration' },
      h('h3', { className: 'dra-groupTitle' }, t('configurationTitle')),
      h('p', { className: 'dra-groupDesc' }, t('configurationBody')),
      row('enableGateway', null, switchControl('enabled', 'enableGateway')),
      row('modeLocal', modeHint('local', form.local === true), switchControl('local', 'modeLocal')),
      row('modeLan', modeHint('lan', form.lan === true), switchControl('lan', 'modeLan', button('discoverNetwork', () => void invoke('discoverNetwork'), { small: true, outline: true, key: 'discover' }))),
      row('modeTailscale', modeHint('tailscale', form.tailscale === true), switchControl('tailscale', 'modeTailscale', button('detectTailscale', () => void invoke('detectTailscale'), { small: true, outline: true, key: 'detect' }))),
      row('modeTunnel', null, switchControl('tunnelEnabled', 'modeTunnel')),
      areaFeedback('lan'), areaFeedback('tailscale'),
      field('listenPort', 'gatewayPort', { type: 'number' }),
      field('targetHost', 'targetHost'),
      field('targetPort', 'targetPort', { type: 'number' }),
      selectField('targetProtocol', 'targetProtocol', [['http', 'protocolHttp'], ['https', 'protocolHttps']]),
      field('sessionTtlMinutes', 'sessionTtlMinutes', { type: 'number' }),
      field('maxRequestBodyBytes', 'maxRequestBodyBytes', { type: 'number' }),
      field('adminPasswordSecretRef', 'adminPasswordSecretRef'),
      textArea('trustedProxyCidrs', 'trustedProxyCidrs'),
      form.tunnelEnabled ? field('publicBaseUrl', 'publicBaseUrl', { type: 'url' }) : null,
      form.tunnelEnabled ? selectField('tunnelProvider', 'tunnelProvider', [['none', 'providerNone'], ['frp', 'providerFrp'], ['custom', 'providerCustom']]) : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? field('frpExecutablePath', 'frpExecutablePath') : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? field('frpServerAddress', 'frpServerAddress') : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? field('frpServerPort', 'frpServerPort', { type: 'number' }) : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? selectField('frpAuthMethod', 'frpAuthMethod', [['token', 'authToken'], ['oidc', 'authOidc'], ['none', 'authNone']]) : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? field('frpTokenSecretRef', 'frpTokenSecretRef') : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? field('frpToken', 'frpToken', { type: 'password' }) : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? selectField('frpTransport', 'frpTransport', [['https', 'protocolHttps'], ['http', 'protocolHttp'], ['stcp', 'transportStcp']]) : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' && form.frpTransport !== 'stcp' ? field('frpCustomDomain', 'frpCustomDomain') : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' && form.frpTransport === 'stcp' ? field('frpStcpSecretRef', 'frpStcpSecretRef') : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' && form.frpTransport === 'stcp' ? field('frpStcpSecret', 'frpStcpSecret', { type: 'password' }) : null,
      form.tunnelEnabled && form.tunnelProvider === 'custom' ? field('customCommand', 'customCommand') : null,
      form.tunnelEnabled && form.tunnelProvider === 'custom' ? textArea('customArgs', 'customArgs') : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? row('frpTlsEnabled', null, switchControl('frpTlsEnabled', 'frpTlsEnabled')) : null,
      form.tunnelEnabled && form.tunnelProvider === 'frp' ? row('frpStartWithDsh', null, switchControl('frpStartWithDsh', 'frpStartWithDsh')) : null,
      h('div', { className: 'dra-actions', key: 'save-actions' },
        button('saveAndApply', () => void save(), { primary: true }),
        areaFeedback('save'))),

    // Administrator password
    h('section', { className: 'dra-group', key: 'password' },
      h('h3', { className: 'dra-groupTitle' }, t(status.administratorConfigured ? 'changePasswordTitle' : 'initializePasswordTitle')),
      h('p', { className: 'dra-groupDesc' }, t(status.administratorConfigured ? 'changePasswordBody' : 'initializePasswordBody')),
      status.administratorConfigured ? h('div', { className: 'dra-field', key: 'current' },
        h('label', { className: 'dra-label', htmlFor: 'dra-current-password' }, t('currentPassword')),
        passwordInput(currentPassword, setCurrentPassword, 'dra-current-password')) : null,
      h('div', { className: 'dra-field', key: 'new' },
        h('label', { className: 'dra-label', htmlFor: 'dra-new-password' }, t('newPassword')),
        passwordInput(newPassword, setNewPassword, 'dra-new-password')),
      h('div', { className: 'dra-field', key: 'confirm' },
        h('label', { className: 'dra-label', htmlFor: 'dra-confirm-password' }, t('confirmPassword')),
        passwordInput(confirmPassword, setConfirmPassword, 'dra-confirm-password')),
      h('div', { className: 'dra-actions', key: 'password-actions' },
        button(status.administratorConfigured ? 'changePassword' : 'initializePassword', () => void changePassword(), { primary: true }),
        areaFeedback('password'))),

    // Connections and sessions
    h('section', { className: 'dra-group', key: 'tunnel' },
      h('h3', { className: 'dra-groupTitle' }, t('tunnelTitle')),
      h('p', { className: 'dra-groupDesc' }, t('tunnelBody')),
      h('div', { className: 'dra-actions', key: 'tunnel-actions' },
        button('startTunnel', () => void invoke('startTunnel'), { primary: true }),
        button('restartTunnel', () => void invoke('restartTunnel'), { outline: true }),
        button('revokeSessions', () => void invoke('revokeAllSessions'), { disabled: !!busy || !status.running }))),

    h(UsersSection, { t, call, React }),
    accountGroup)
}

type UserMeta = { id: string, username: string, role: string, enabled: boolean, createdAt: string }
type WorkspaceRow = { workspaceId: string, title: string, path: string, sessionIds: string[] }
type WorkspaceGrantRow = { workspaceId: string, userId: string, sessionIds: string[], wholeProject?: boolean }
/** Sessions shown per page in the assignment picker; titles are read per page. */
const sessionPageSize = 10
function UsersSection({ t, call, React }: { t: Translator, call: HostCall, React: ReactLike }) {
  const h = React.createElement
  const [users, setUsers] = React.useState<UserMeta[]>([])
  const [workspaces, setWorkspaces] = React.useState<WorkspaceRow[]>([])
  const [grants, setGrants] = React.useState<WorkspaceGrantRow[]>([])
  const [busy, setBusy] = React.useState('')
  const [feedback, setFeedback] = React.useState<Feedback>(undefined)
  const [newUsername, setNewUsername] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [newRole, setNewRole] = React.useState('user')
  const [editPasswords, setEditPasswords] = React.useState<Record<string, string>>({})
  const [selectedWorkspace, setSelectedWorkspace] = React.useState('')
  const [selectedUsers, setSelectedUsers] = React.useState<Record<string, boolean>>({})
  const [selectedSessions, setSelectedSessions] = React.useState<Record<string, boolean>>({})
  const [sessionPage, setSessionPage] = React.useState(0)
  const [sessionTitles, setSessionTitles] = React.useState<Record<string, string>>({})
  const [wholeProject, setWholeProject] = React.useState(true)
  const load = React.useCallback(async () => {
    try { const u = objectOf(await call('listUsers')); setUsers(Array.isArray(u.users) ? u.users : []) } catch { /* keep previous list */ }
    try { const g = objectOf(await call('listWorkspaceGrants')); setGrants(Array.isArray(g.grants) ? g.grants : []) } catch { setGrants([]) }
    try {
      const listed = objectOf(await call('listWorkspaces'))
      setWorkspaces((Array.isArray(listed.workspaces) ? listed.workspaces : []).map((item: any) => ({
        workspaceId: text(item.workspaceId), title: text(item.title) || text(item.path), path: text(item.path), sessionIds: Array.isArray(item.sessionIds) ? item.sessionIds : [],
      })))
    } catch { setWorkspaces([]) }
  }, [call])
  React.useEffect(() => { void load() }, [load])
  const run = React.useCallback(async (method: string, args: unknown, messageKey: string) => { setBusy(method); setFeedback(undefined); try { await call(method, args); setFeedback({ tone: 'success', message: t(messageKey) }); await load() } catch (error) { setFeedback({ tone: 'error', message: error instanceof Error ? error.message : String(error) }) } finally { setBusy('') } }, [call, load, t])
  const setEdit = (id: string, value: string) => setEditPasswords((previous) => ({ ...previous, [id]: value }))
  const button = (label: string, onClick: () => void, options: { primary?: boolean, outline?: boolean, small?: boolean, disabled?: boolean, key?: string } = {}) => h('button', {
    type: 'button', key: options.key ?? label,
    className: `dra-btn${options.primary ? ' dra-btnPrimary' : ''}${options.outline ? ' dra-btnOutline' : ''}${options.small ? ' dra-btnSm' : ''}`,
    disabled: options.disabled ?? !!busy,
    onClick,
  }, t(label))
  const field = (id: string, label: string, value: string, onChange: (next: string) => void, type = 'text', placeholder?: string) => h('div', { className: 'dra-field', key: id },
    h('label', { className: 'dra-label', htmlFor: id }, t(label)),
    h('input', { id, className: 'dra-input', type, placeholder, value, disabled: !!busy, onChange: (e: any) => onChange(e.target.value) }))
  const selectRaw = (id: string, label: string, value: string, options: Array<[string, string]>, onChange: (next: string) => void) => h('div', { className: 'dra-field', key: id },
    h('label', { className: 'dra-label', htmlFor: id }, t(label)),
    h('select', { id, className: 'dra-input', value, disabled: !!busy, onChange: (e: any) => onChange(e.target.value) },
      ...options.map(([optionValue, optionLabel]) => h('option', { value: optionValue, key: optionValue }, optionLabel))))
  const checkboxRow = (key: string, label: string, checked: boolean, onToggle: () => void, description?: string) => h('label', { className: 'dra-row', key, htmlFor: `dra-${key}` },
    h('input', { id: `dra-${key}`, type: 'checkbox', checked, disabled: !!busy, onChange: onToggle }),
    h('div', { className: 'dra-rowText' },
      h('span', { className: 'dra-title' }, label),
      description ? h('p', { className: 'dra-desc' }, description) : null))
  const userRow = (user: UserMeta) => h('div', { className: 'dra-row', key: user.id },
    h('div', { className: 'dra-rowText' },
      h('span', { className: 'dra-title' }, user.username),
      h('p', { className: 'dra-desc' }, `${user.role === 'admin' ? t('roleAdmin') : t('roleUser')} · ${user.enabled ? t('enabledLabel') : t('disabledLabel')}`)),
    h('div', { className: 'dra-control' },
      h('input', {
        id: `dra-user-password-${user.id}`, className: 'dra-input dra-inputSm', type: 'password', autoComplete: 'new-password',
        placeholder: t('newPassword'), value: editPasswords[user.id] ?? '', disabled: !!busy,
        onChange: (e: any) => setEdit(user.id, e.target.value),
      }),
      button('savePassword', () => void run('setUserPassword', { request: { userId: user.id, newPassword: editPasswords[user.id] } }, 'passwordChanged'), { small: true, outline: true, disabled: !!busy || !editPasswords[user.id] || editPasswords[user.id].length < 10, key: `pw-${user.id}` }),
      button(user.enabled ? 'disableUser' : 'enableUser', () => void run('setUserEnabled', { request: { userId: user.id, enabled: !user.enabled } }, 'userUpdated'), { small: true, key: `en-${user.id}` }),
      button('deleteUser', () => void run('deleteUser', { request: { userId: user.id } }, 'userDeleted'), { small: true, key: 'del-' + user.id })))
  const current = workspaces.find((workspace) => workspace.workspaceId === selectedWorkspace)
  // Administrators always see every project; only subusers can be assigned one.
  const assignableUsers = users.filter((user) => user.role !== 'admin')
  const pageSessions = current ? current.sessionIds.slice(sessionPage * sessionPageSize, sessionPage * sessionPageSize + sessionPageSize) : []
  const pageCount = current ? Math.max(1, Math.ceil(current.sessionIds.length / sessionPageSize)) : 1
  // Titles live in the Host's session log, so only the visible page is read.
  React.useEffect(() => {
    if (wholeProject || pageSessions.length === 0) return
    let live = true
    void (async () => {
      try {
        const listed = objectOf(await call('sessionTitles', { request: { sessionIds: pageSessions } }))
        const titles = listed.titles && typeof listed.titles === 'object' && !Array.isArray(listed.titles) ? listed.titles as Record<string, unknown> : {}
        if (!live) return
        setSessionTitles((previous) => {
          const next = { ...previous }
          for (const [sessionId, title] of Object.entries(titles)) if (typeof title === 'string' && title.length > 0) next[sessionId] = title
          return next
        })
      } catch { /* the session id stays as the label. */ }
    })()
    return () => { live = false }
    // pageSessions is derived from current and sessionPage, so those are the real inputs.
  }, [call, current, sessionPage, wholeProject])
  const chooseWorkspace = (workspaceId: string) => {
    setSelectedWorkspace(workspaceId)
    setSessionPage(0)
    const workspace = workspaces.find((item) => item.workspaceId === workspaceId)
    // Default: share every session in the project; the administrator unchecks exceptions.
    const sessions: Record<string, boolean> = {}
    for (const sessionId of workspace?.sessionIds ?? []) sessions[sessionId] = true
    setSelectedSessions(sessions)
  }
  const grantRow = (grant: WorkspaceGrantRow) => {
    const workspace = workspaces.find((item) => item.workspaceId === grant.workspaceId)
    const total = workspace?.sessionIds.length ?? 0
    // Only sessions still inside the project count as shared; a deleted one is not.
    const shared = workspace ? grant.sessionIds.filter((sessionId) => workspace.sessionIds.includes(sessionId)).length : grant.sessionIds.length
    const scope = grant.wholeProject
      ? t('wholeProjectCount').replace('{count}', String(total))
      : shared > 0
        ? t('sessionsSharedOfTotal').replace('{shared}', String(shared)).replace('{total}', String(total))
        : t('projectOnly')
    return h('div', { className: 'dra-row', key: `${grant.workspaceId}:${grant.userId}` },
      h('div', { className: 'dra-rowText' },
        h('span', { className: 'dra-title' }, workspace?.title ?? grant.workspaceId),
        h('p', { className: 'dra-desc' }, `${t('assignTo')} ${users.find((user) => user.id === grant.userId)?.username ?? grant.userId} · ${scope}`)),
      h('div', { className: 'dra-control' },
        button('revokeAssignment', () => void run('revokeWorkspace', { request: { workspaceId: grant.workspaceId, userId: grant.userId } }, 'workspaceRevoked'), { small: true, key: `revoke-${grant.workspaceId}-${grant.userId}` })))
  }
  return h('section', { className: 'dra-group', key: 'users' },
    h('h3', { className: 'dra-groupTitle' }, t('usersTitle')),
    h('p', { className: 'dra-groupDesc' }, t('usersBody')),
    field('dra-new-username', 'username', newUsername, setNewUsername, 'text', 'alice'),
    field('dra-new-user-password', 'newPassword', newPassword, setNewPassword, 'password'),
    selectRaw('dra-new-user-role', 'role', newRole, [['user', t('roleUser')], ['admin', t('roleAdmin')]], setNewRole),
    h('div', { className: 'dra-actions', key: 'create-user' },
      button('createUser', () => void (async () => { await run('createUser', { request: { username: newUsername.trim(), password: newPassword, role: newRole } }, 'userCreated'); setNewUsername(''); setNewPassword('') })(), { primary: true, disabled: !!busy || !newUsername.trim() || newPassword.length < 10 }),
      feedback ? h('p', { className: 'dra-status', 'data-tone': feedback.tone, role: feedback.tone === 'error' ? 'alert' : 'status' }, feedback.message) : null),
    h('div', { className: 'dra-row', key: 'user-list-title' }, h('div', { className: 'dra-rowText' }, h('span', { className: 'dra-title' }, t('userListTitle')))),
    ...(users.length ? users.map(userRow) : [h('p', { className: 'dra-empty', key: 'no-users' }, t('userListEmpty'))]),

    // Project assignment: a session is never shared on its own, it always
    // travels with its project; all sessions start checked and can be unchecked.
    h('div', { className: 'dra-row', key: 'grants-title' }, h('div', { className: 'dra-rowText' }, h('span', { className: 'dra-title' }, t('workspaceAssignmentTitle')))),
    h('p', { className: 'dra-groupDesc', key: 'grants-desc' }, t('workspaceAssignmentBody')),
    workspaces.length
      ? selectRaw('dra-grant-workspace', 'project', selectedWorkspace, [['', ''], ...workspaces.map((workspace) => [workspace.workspaceId, `${workspace.title} · ${workspace.path}`] as [string, string])], chooseWorkspace)
      : h('p', { className: 'dra-empty', key: 'no-workspaces' }, t('noWorkspaces')),
    current ? h('div', { className: 'dra-row', key: 'grant-users-title' }, h('div', { className: 'dra-rowText' }, h('span', { className: 'dra-title' }, t('assignTo')))) : null,
    // Administrators see every project through the role check, so assigning one is noise.
    ...(current ? assignableUsers.map((user) => checkboxRow(`grant-user-${user.id}`, user.username, selectedUsers[user.id] === true, () => setSelectedUsers((previous) => ({ ...previous, [user.id]: !previous[user.id] })))) : []),
    current && assignableUsers.length === 0 ? h('p', { className: 'dra-empty', key: 'no-assignable' }, t('adminAlwaysVisible')) : null,
    // Whole project by default: it covers sessions created later too. Uncheck it to
    // pick the current sessions one by one (all checked, exceptions unchecked).
    current ? checkboxRow('grant-whole-project', t('assignWholeProject'), wholeProject, () => setWholeProject((value) => !value), t('assignWholeProjectHint')) : null,
    current && !wholeProject && current.sessionIds.length ? h('div', { className: 'dra-row', key: 'grant-sessions-title' }, h('div', { className: 'dra-rowText' }, h('span', { className: 'dra-title' }, t('sessionsToShare')))) : null,
    ...(wholeProject ? [] : pageSessions.map((sessionId) => checkboxRow(`grant-session-${sessionId}`, sessionTitles[sessionId] ?? sessionId, selectedSessions[sessionId] !== false, () => setSelectedSessions((previous) => ({ ...previous, [sessionId]: previous[sessionId] === false }))))),
    current && !wholeProject && pageCount > 1 ? h('div', { className: 'dra-actions', key: 'grant-session-pager' },
      button('pagePrev', () => setSessionPage((page) => Math.max(0, page - 1)), { small: true, outline: true, disabled: !!busy || sessionPage === 0, key: 'page-prev' }),
      h('span', { className: 'dra-desc', key: 'page-indicator' }, t('pageOf').replace('{page}', String(sessionPage + 1)).replace('{pages}', String(pageCount))),
      button('pageNext', () => setSessionPage((page) => Math.min(pageCount - 1, page + 1)), { small: true, outline: true, disabled: !!busy || sessionPage >= pageCount - 1, key: 'page-next' })) : null,
    current ? h('div', { className: 'dra-actions', key: 'assign' },
      button('assignWorkspace', () => {
        const userIds = assignableUsers.filter((user) => selectedUsers[user.id] === true).map((user) => user.id)
        const sessionIds = wholeProject ? [] : current.sessionIds.filter((sessionId) => selectedSessions[sessionId] !== false)
        void run('assignWorkspace', { request: { workspaceId: current.workspaceId, userIds, sessionIds, wholeProject } }, 'workspaceAssigned')
      }, { primary: true, disabled: !!busy || assignableUsers.every((user) => selectedUsers[user.id] !== true) })) : null,
    ...(grants.length ? grants.map(grantRow) : [h('p', { className: 'dra-empty', key: 'no-grants' }, t('noGrants'))]))
}

async function callRemoteHost(ctx: ClientContext, method: string, args: Record<string, unknown> = {}): Promise<unknown> { return callDshHost(ctx, `${remoteNamespace}/${method}`, args) }
async function callDshHost(ctx: ClientContext, endpoint: string, args: Record<string, unknown> = {}): Promise<unknown> { const result = await ctx.connection.rpc.call('/api', endpoint, { args }); if (result.ok) return result.value; throw new Error(result.error?.message ?? `Remote call ${endpoint} failed.`) }
function insertStyles(): (() => void) | void { if (typeof document === 'undefined' || !document.head) return; const existing = document.head.querySelector('style[data-dsh-remote-access-styles]'); if (existing) return; const style = document.createElement('style'); style.dataset.dshRemoteAccessStyles=''; style.textContent=css; document.head.append(style); return () => style.remove() }
export function createClientModule(React: ReactLike) { return { inject: ['slots','locale','connection'], apply(ctx: ClientContext) { ctx.effect(() => insertStyles()); ctx.effect(() => ctx.locale.register(localeNamespace,dictionaries)); const t=ctx.locale.bind(localeNamespace); const call:HostCall=(method,args)=>callRemoteHost(ctx,method,(args as Record<string,unknown>|undefined)??{}); ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({name:'settings.section',id:sectionId,order:80,label:()=>t('title'),inject:()=>({t,call,React})},SettingsSection))) } } }
export const clientModule = { packageId, sectionId, css }
