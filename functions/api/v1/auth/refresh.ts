import { AppError, json, route } from '../../../_lib/core'
import { clearedRefreshCookie, readCookie, refreshCookie, signAccessToken } from '../../../_lib/auth'
import { createRefreshToken, hashRefreshToken, randomId } from '../../../_lib/crypto'
import { db } from '../../../_lib/db'

const REFRESH_TTL_SEC = 30 * 24 * 60 * 60

export const onRequestPost = route(async ({ request, env }) => {
  const token = readCookie(request, 'refresh_token')
  if (!token) throw new AppError(401, 'REFRESH_REQUIRED', '缺少刷新凭证')

  const sql = db(env.DATABASE_URL)
  const nowSec = Math.floor(Date.now() / 1000)
  const tokenHash = await hashRefreshToken(token)
  const rows = await sql`select id, "userId", "expiresAt" <= to_timestamp(${nowSec})::timestamp as expired from "RefreshToken" where "tokenHash" = ${tokenHash} and "revokedAt" is null limit 1`
  const stored = rows[0] as { id: string; userId: string; expired: boolean } | undefined

  const invalid = () => json({ error: { code: 'REFRESH_INVALID', message: '刷新凭证无效或已过期' } }, 401, { 'set-cookie': clearedRefreshCookie() })
  if (!stored || stored.expired) return invalid()

  const users = await sql`select id, phone, name from "User" where id = ${stored.userId} limit 1`
  const user = users[0] as { id: string; phone: string; name: string } | undefined
  if (!user) return invalid()

  const roleRows = await sql`select role from "UserRole" where "userId" = ${user.id}`
  const roles = roleRows.map((row) => row.role as string)
  const accessToken = await signAccessToken(env, user.id, roles)

  const nextToken = createRefreshToken()
  const nextHash = await hashRefreshToken(nextToken)
  const rotated = await sql`with revoked as (
      update "RefreshToken" set "revokedAt" = to_timestamp(${nowSec})::timestamp
      where id = ${stored.id} and "revokedAt" is null
      returning id
    )
    insert into "RefreshToken" (id, "tokenHash", "userId", "expiresAt")
    select ${randomId()}, ${nextHash}, ${user.id}, to_timestamp(${nowSec + REFRESH_TTL_SEC})::timestamp from revoked
    returning id`
  if (rotated.length === 0) return invalid()

  return json({ accessToken }, 200, { 'set-cookie': refreshCookie(nextToken) })
})
