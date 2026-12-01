import { SignJWT, jwtVerify } from 'jose'
import { AppError, type Env } from './core'
import { createRefreshToken, hashRefreshToken, randomId } from './crypto'
import { db } from './db'

const ACCESS_TTL = '15m'
const REFRESH_TTL_SEC = 30 * 24 * 60 * 60
const COOKIE_PATH = '/api/v1/auth'

function signingKey(env: Env): Uint8Array {
  return new TextEncoder().encode(env.JWT_ACCESS_SECRET)
}

export async function signAccessToken(env: Env, userId: string, roles: string[]): Promise<string> {
  return new SignJWT({ roles })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(ACCESS_TTL)
    .sign(signingKey(env))
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie') ?? ''
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return rest.join('=')
  }
  return null
}

export async function authenticate(env: Env, request: Request): Promise<{ id: string; roles: string[] }> {
  const header = request.headers.get('Authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) throw new AppError(401, 'UNAUTHORIZED', '登录状态无效或已过期')
  try {
    const { payload } = await jwtVerify(token, signingKey(env), { algorithms: ['HS256'] })
    if (!payload.sub) throw new Error('missing subject')
    return { id: payload.sub, roles: Array.isArray(payload.roles) ? (payload.roles as string[]) : [] }
  } catch {
    throw new AppError(401, 'UNAUTHORIZED', '登录状态无效或已过期')
  }
}

function cookie(name: string, value: string, maxAge: number): string {
  return `${name}=${value}; Path=${COOKIE_PATH}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`
}

export function refreshCookie(token: string): string {
  return cookie('refresh_token', token, REFRESH_TTL_SEC)
}

export function clearedRefreshCookie(): string {
  return cookie('refresh_token', '', 0)
}

/** 签发 access token 并把刷新凭证落到库里，返回需要写回的 Set-Cookie。 */
export async function issueTokens(env: Env, userId: string, roles: string[]): Promise<{ accessToken: string; cookie: string }> {
  const accessToken = await signAccessToken(env, userId, roles)
  const refreshToken = createRefreshToken()
  const tokenHash = await hashRefreshToken(refreshToken)
  const sql = db(env.DATABASE_URL)
  await sql`insert into "RefreshToken" (id, "tokenHash", "userId", "expiresAt") values (${randomId()}, ${tokenHash}, ${userId}, to_timestamp(${Math.floor(Date.now() / 1000) + REFRESH_TTL_SEC})::timestamp)`
  return { accessToken, cookie: refreshCookie(refreshToken) }
}
