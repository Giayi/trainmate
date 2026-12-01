export type AuthMode = 'api' | 'local'

export interface AuthUser {
  id: string
  phone: string
  name: string
  roles: string[]
}

export interface AuthSession {
  user: AuthUser
  mode: AuthMode
  loginAt: string
}

export interface LoginInput {
  phone: string
  password: string
}

export interface RegisterInput extends LoginInput {
  name: string
}

export type CodePurpose = 'LOGIN' | 'RESET'

export interface CodeLoginInput {
  phone: string
  code: string
}

export interface ResetPasswordInput extends CodeLoginInput {
  password: string
}

export interface SendCodeResult {
  expiresIn: number
  devCode?: string
}

export interface RestoreResult {
  user: AuthUser | null
  reason: 'ok' | 'anonymous' | 'network'
}

export class AuthError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

const rawApiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '').trim()
export const AUTH_API_BASE = rawApiBase.replace(/\/+$/, '')

/**
 * 生产构建默认走同源认证（Cloudflare Pages Functions），无需配置 VITE_API_BASE_URL；
 * 本地 vite dev 未配置后端地址时退回本地演示账号，便于纯前端调试。
 */
export const authMode: AuthMode = AUTH_API_BASE || import.meta.env.PROD ? 'api' : 'local'

export interface AuthServerHealth {
  ok: boolean
  configured: boolean
  devCode: boolean
}

/** 探测同源认证服务是否已配置环境变量；网络失败或路由缺失返回 null。 */
export async function probeAuthServer(): Promise<AuthServerHealth | null> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(`${AUTH_API_BASE}/api/v1/health`, {
      credentials: 'include',
      signal: controller.signal,
    })
    if (!response.ok) return null
    const payload = (await response.json().catch(() => null)) as Partial<AuthServerHealth> | null
    if (!payload || typeof payload.configured !== 'boolean') return null
    return { ok: payload.ok === true, configured: payload.configured, devCode: payload.devCode === true }
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export const DEMO_ACCOUNT = {
  phone: '13800138000',
  password: 'trainmate123',
  name: '林小满',
} as const

const ACCOUNTS_KEY = 'trainmate-auth-accounts-v1'
const SESSION_KEY = 'trainmate-auth-session-v1'
const CODES_KEY = 'trainmate-auth-codes-v1'

const CODE_TTL_MS = 5 * 60 * 1000
const CODE_RESEND_MS = 60 * 1000
const CODE_WINDOW_MS = 60 * 60 * 1000
const CODE_WINDOW_LIMIT = 5
const CODE_MAX_ATTEMPTS = 5

interface LocalCodeRecord {
  phone: string
  purpose: CodePurpose
  salt: string
  codeHash: string
  createdAt: number
  expiresAt: number
  attempts: number
  consumedAt: number | null
}

interface LocalAccount {
  id: string
  phone: string
  name: string
  roles: string[]
  salt: string
  passwordHash: string
  createdAt: string
}

interface ApiErrorBody {
  error?: { code?: string; message?: string }
}

let accessToken: string | null = null

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // 本地存储不可用时仅保留内存中的登录状态
  }
}

function randomHex(bytes: number): string {
  const buffer = new Uint8Array(bytes)
  crypto.getRandomValues(buffer)
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function sha256(input: string): Promise<string> {
  if (!crypto.subtle) {
    throw new AuthError('CRYPTO_UNAVAILABLE', '当前浏览器环境不支持安全存储，请通过 HTTPS 访问')
  }
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

let seedPromise: Promise<void> | null = null

async function ensureDemoAccount(): Promise<void> {
  if (localStorage.getItem(ACCOUNTS_KEY)) return
  seedPromise ??= (async () => {
    const salt = randomHex(16)
    const account: LocalAccount = {
      id: 'local-demo',
      phone: DEMO_ACCOUNT.phone,
      name: DEMO_ACCOUNT.name,
      roles: ['STUDENT'],
      salt,
      passwordHash: await sha256(`${salt}:${DEMO_ACCOUNT.password}`),
      createdAt: new Date().toISOString(),
    }
    writeJSON(ACCOUNTS_KEY, [account])
  })().finally(() => {
    seedPromise = null
  })
  await seedPromise
}

function toUser(account: LocalAccount): AuthUser {
  return { id: account.id, phone: account.phone, name: account.name, roles: account.roles }
}

export function maskPhone(phone: string): string {
  return /^1\d{10}$/.test(phone) ? `${phone.slice(0, 3)}****${phone.slice(7)}` : phone
}

export function saveSession(user: AuthUser): void {
  writeJSON(SESSION_KEY, { user, mode: authMode, loginAt: new Date().toISOString() } satisfies AuthSession)
}

export function readSession(): AuthSession | null {
  const session = readJSON<AuthSession>(SESSION_KEY)
  if (!session?.user?.id || session.mode !== authMode) return null
  return session
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}

export async function loginLocal(input: LoginInput): Promise<AuthUser> {
  await ensureDemoAccount()
  const accounts = readJSON<LocalAccount[]>(ACCOUNTS_KEY) ?? []
  const account = accounts.find((item) => item.phone === input.phone)
  if (!account) throw new AuthError('INVALID_CREDENTIALS', '手机号或密码错误')
  const hash = await sha256(`${account.salt}:${input.password}`)
  if (hash !== account.passwordHash) throw new AuthError('INVALID_CREDENTIALS', '手机号或密码错误')
  const user = toUser(account)
  saveSession(user)
  return user
}

export async function registerLocal(input: RegisterInput): Promise<AuthUser> {
  await ensureDemoAccount()
  const accounts = readJSON<LocalAccount[]>(ACCOUNTS_KEY) ?? []
  if (accounts.some((item) => item.phone === input.phone)) {
    throw new AuthError('PHONE_EXISTS', '该手机号已注册，请直接登录')
  }
  const salt = randomHex(16)
  const account: LocalAccount = {
    id: `local-${Date.now().toString(36)}-${randomHex(4)}`,
    phone: input.phone,
    name: input.name.trim(),
    roles: ['STUDENT'],
    salt,
    passwordHash: await sha256(`${salt}:${input.password}`),
    createdAt: new Date().toISOString(),
  }
  writeJSON(ACCOUNTS_KEY, [...accounts, account])
  const user = toUser(account)
  saveSession(user)
  return user
}

function readCodes(): LocalCodeRecord[] {
  return readJSON<LocalCodeRecord[]>(CODES_KEY) ?? []
}

function hashLocalCode(salt: string, phone: string, purpose: CodePurpose, code: string): Promise<string> {
  return sha256(`${salt}:${purpose}:${phone}:${code}`)
}

function createNumericCode(): string {
  const buffer = new Uint32Array(1)
  crypto.getRandomValues(buffer)
  return String(buffer[0] % 1_000_000).padStart(6, '0')
}

export async function sendCodeLocal(phone: string, purpose: CodePurpose): Promise<SendCodeResult> {
  await ensureDemoAccount()
  const now = Date.now()
  const accounts = readJSON<LocalAccount[]>(ACCOUNTS_KEY) ?? []
  if (purpose === 'RESET' && !accounts.some((item) => item.phone === phone)) {
    throw new AuthError('PHONE_NOT_REGISTERED', '该手机号未注册，请先创建账号')
  }

  const codes = readCodes()
  const history = codes.filter((item) => item.phone === phone && item.purpose === purpose)
  const latest = history.reduce<LocalCodeRecord | null>(
    (top, item) => (!top || item.createdAt > top.createdAt ? item : top),
    null,
  )
  if (latest && now - latest.createdAt < CODE_RESEND_MS) {
    const retryAfter = Math.ceil((CODE_RESEND_MS - (now - latest.createdAt)) / 1000)
    throw new AuthError('CODE_COOLDOWN', `发送过于频繁，请 ${retryAfter} 秒后重试`)
  }
  if (history.filter((item) => now - item.createdAt < CODE_WINDOW_MS).length >= CODE_WINDOW_LIMIT) {
    throw new AuthError('CODE_LIMIT', '验证码获取次数过多，请稍后再试')
  }

  const code = createNumericCode()
  const salt = randomHex(8)
  const record: LocalCodeRecord = {
    phone,
    purpose,
    salt,
    codeHash: await hashLocalCode(salt, phone, purpose, code),
    createdAt: now,
    expiresAt: now + CODE_TTL_MS,
    attempts: 0,
    consumedAt: null,
  }
  writeJSON(
    CODES_KEY,
    codes
      .map((item) =>
        item.phone === phone && item.purpose === purpose && item.consumedAt === null ? { ...item, consumedAt: now } : item,
      )
      .concat(record),
  )

  return { expiresIn: Math.round(CODE_TTL_MS / 1000), devCode: code }
}

async function consumeLocalCode(phone: string, purpose: CodePurpose, code: string): Promise<void> {
  const now = Date.now()
  const codes = readCodes()
  let index = -1
  codes.forEach((item, position) => {
    const eligible = item.phone === phone && item.purpose === purpose && item.consumedAt === null
    if (eligible && (index < 0 || item.createdAt > codes[index].createdAt)) index = position
  })
  if (index < 0) throw new AuthError('CODE_NOT_FOUND', '请先获取验证码')

  const record = codes[index]
  const patch = (updates: Partial<LocalCodeRecord>) => {
    codes[index] = { ...record, ...updates }
    writeJSON(CODES_KEY, codes)
  }

  if (record.expiresAt <= now) {
    patch({ consumedAt: now })
    throw new AuthError('CODE_EXPIRED', '验证码已过期，请重新获取')
  }
  if (record.attempts >= CODE_MAX_ATTEMPTS) {
    patch({ consumedAt: now })
    throw new AuthError('CODE_ATTEMPTS', '验证码尝试次数过多，请重新获取')
  }
  if ((await hashLocalCode(record.salt, phone, purpose, code)) !== record.codeHash) {
    patch({ attempts: record.attempts + 1 })
    throw new AuthError('CODE_INVALID', '验证码错误')
  }
  patch({ consumedAt: now })
}

export async function loginByCodeLocal(input: CodeLoginInput): Promise<AuthUser> {
  await ensureDemoAccount()
  await consumeLocalCode(input.phone, 'LOGIN', input.code)
  const accounts = readJSON<LocalAccount[]>(ACCOUNTS_KEY) ?? []
  const existing = accounts.find((item) => item.phone === input.phone)
  if (existing) {
    const user = toUser(existing)
    saveSession(user)
    return user
  }

  const salt = randomHex(16)
  const account: LocalAccount = {
    id: `local-${Date.now().toString(36)}-${randomHex(4)}`,
    phone: input.phone,
    name: `学员${input.phone.slice(-4)}`,
    roles: ['STUDENT'],
    salt,
    passwordHash: await sha256(`${salt}:${randomHex(24)}`),
    createdAt: new Date().toISOString(),
  }
  writeJSON(ACCOUNTS_KEY, [...accounts, account])
  const user = toUser(account)
  saveSession(user)
  return user
}

export async function resetPasswordLocal(input: ResetPasswordInput): Promise<void> {
  const accounts = readJSON<LocalAccount[]>(ACCOUNTS_KEY) ?? []
  const index = accounts.findIndex((item) => item.phone === input.phone)
  if (index < 0) throw new AuthError('PHONE_NOT_REGISTERED', '该手机号未注册，请先创建账号')
  await consumeLocalCode(input.phone, 'RESET', input.code)
  const salt = randomHex(16)
  accounts[index] = { ...accounts[index], salt, passwordHash: await sha256(`${salt}:${input.password}`) }
  writeJSON(ACCOUNTS_KEY, accounts)
}

async function apiRequest<T>(
  path: string,
  init: { method?: 'GET' | 'POST'; body?: unknown; withAuth?: boolean } = {},
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    const response = await fetch(`${AUTH_API_BASE}${path}`, {
      method: init.method ?? 'GET',
      credentials: 'include',
      headers: {
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(init.withAuth && accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
    })
    const payload = (await response.json().catch(() => null)) as (T & ApiErrorBody) | null
    if (!response.ok) {
      throw new AuthError(
        payload?.error?.code ?? 'REQUEST_FAILED',
        payload?.error?.message ?? '请求失败，请稍后再试',
      )
    }
    return payload as T
  } catch (error) {
    if (error instanceof AuthError) throw error
    throw new AuthError('NETWORK_ERROR', '无法连接认证服务，请检查网络后重试')
  } finally {
    clearTimeout(timer)
  }
}

export async function loginRemote(input: LoginInput): Promise<AuthUser> {
  const data = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/login', {
    method: 'POST',
    body: input,
  })
  accessToken = data.accessToken
  saveSession(data.user)
  return data.user
}

export async function registerRemote(input: RegisterInput): Promise<AuthUser> {
  const data = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/register', {
    method: 'POST',
    body: input,
  })
  accessToken = data.accessToken
  saveSession(data.user)
  return data.user
}

export async function sendCodeRemote(phone: string, purpose: CodePurpose): Promise<SendCodeResult> {
  return apiRequest<SendCodeResult>('/api/v1/auth/send-code', { method: 'POST', body: { phone, purpose } })
}

export async function loginByCodeRemote(input: CodeLoginInput): Promise<AuthUser> {
  const data = await apiRequest<{ accessToken: string; user: AuthUser }>('/api/v1/auth/login-by-code', {
    method: 'POST',
    body: input,
  })
  accessToken = data.accessToken
  saveSession(data.user)
  return data.user
}

export async function resetPasswordRemote(input: ResetPasswordInput): Promise<void> {
  await apiRequest('/api/v1/auth/reset-password', { method: 'POST', body: input })
}

export async function logoutRemote(): Promise<void> {
  try {
    await apiRequest('/api/v1/auth/logout', { method: 'POST' })
  } catch {
    // 退出登录以本地清理为准；即使服务端不可达也允许用户登出
  }
  accessToken = null
  clearSession()
}

let restorePromise: Promise<RestoreResult> | null = null

async function doRestore(): Promise<RestoreResult> {
  try {
    const refreshed = await apiRequest<{ accessToken: string }>('/api/v1/auth/refresh', { method: 'POST' })
    accessToken = refreshed.accessToken
    const me = await apiRequest<{ user: AuthUser }>('/api/v1/auth/me', { withAuth: true })
    saveSession(me.user)
    return { user: me.user, reason: 'ok' }
  } catch (error) {
    accessToken = null
    if (error instanceof AuthError && (error.code === 'REFRESH_REQUIRED' || error.code === 'REFRESH_INVALID')) {
      clearSession()
      return { user: null, reason: 'anonymous' }
    }
    return { user: null, reason: 'network' }
  }
}

/** 并发调用共享同一个恢复请求，避免刷新凭证被重复轮换。 */
export function restoreRemoteSession(): Promise<RestoreResult> {
  restorePromise ??= doRestore().finally(() => {
    restorePromise = null
  })
  return restorePromise
}
