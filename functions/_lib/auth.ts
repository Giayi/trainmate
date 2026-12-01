import { SignJWT } from 'jose'
import type { Env } from './core'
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
