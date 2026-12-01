import { json, route } from '../../../_lib/core'
import { clearedRefreshCookie, readCookie } from '../../../_lib/auth'
import { hashRefreshToken } from '../../../_lib/crypto'
import { db } from '../../../_lib/db'

// 不强制 access token 有效：即使令牌过期，用户也应能清理刷新凭证
export const onRequestPost = route(async ({ request, env }) => {
  const token = readCookie(request, 'refresh_token')
  if (token) {
    const sql = db(env.DATABASE_URL)
    const tokenHash = await hashRefreshToken(token)
    await sql`update "RefreshToken" set "revokedAt" = to_timestamp(${Math.floor(Date.now() / 1000)})::timestamp where "tokenHash" = ${tokenHash} and "revokedAt" is null`
  }
  return json({ success: true }, 200, { 'set-cookie': clearedRefreshCookie() })
})
