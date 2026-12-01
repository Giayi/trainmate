import { AppError, field, json, PHONE_PATTERN, readJson, route } from '../../../_lib/core'
import { issueTokens } from '../../../_lib/auth'
import { db } from '../../../_lib/db'
import { verifyPassword } from '../../../_lib/password'

// 手机号不存在时也跑一遍 PBKDF2，避免用响应时间判断账号是否注册
const DUMMY_HASH = `pbkdf2-sha256$10000$${'0'.repeat(32)}$${'0'.repeat(64)}`

export const onRequestPost = route(async ({ request, env }) => {
  const body = await readJson(request)
  const phone = field(body, 'phone', { pattern: PHONE_PATTERN })
  const password = field(body, 'password', { min: 8, max: 72 })

  const sql = db(env.DATABASE_URL)
  const rows = await sql`select id, name, "passwordHash" from "User" where phone = ${phone} limit 1`
  const user = rows[0] as { id: string; name: string; passwordHash: string } | undefined

  const valid = await verifyPassword(env.PASSWORD_PEPPER, user?.passwordHash ?? DUMMY_HASH, password)
  if (!user || !valid) throw new AppError(401, 'INVALID_CREDENTIALS', '手机号或密码错误')

  const roleRows = await sql`select role from "UserRole" where "userId" = ${user.id}`
  const roles = roleRows.map((row) => row.role as string)

  const { accessToken, cookie } = await issueTokens(env, user.id, roles)
  return json({ accessToken, user: { id: user.id, phone, name: user.name, roles } }, 200, { 'set-cookie': cookie })
})
