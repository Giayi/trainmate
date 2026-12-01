import { CODE_PATTERN, field, json, PHONE_PATTERN, readJson, route, AppError } from '../../../_lib/core'
import { consumeCode } from '../../../_lib/verification'
import { hashPassword } from '../../../_lib/password'
import { db } from '../../../_lib/db'

export const onRequestPost = route(async ({ request, env }) => {
  const body = await readJson(request)
  const phone = field(body, 'phone', { pattern: PHONE_PATTERN })
  const code = field(body, 'code', { pattern: CODE_PATTERN })
  const password = field(body, 'password', { min: 8, max: 72 })

  const sql = db(env.DATABASE_URL)
  const rows = await sql`select id from "User" where phone = ${phone} limit 1`
  if (rows.length === 0) throw new AppError(404, 'PHONE_NOT_REGISTERED', '该手机号未注册')

  await consumeCode(env, phone, 'RESET', code)

  const userId = rows[0].id as string
  const passwordHash = await hashPassword(env.PASSWORD_PEPPER, password)
  const nowSec = Math.floor(Date.now() / 1000)
  await sql.transaction([
    sql`update "User" set "passwordHash" = ${passwordHash}, "updatedAt" = to_timestamp(${nowSec})::timestamp where id = ${userId}`,
    sql`update "RefreshToken" set "revokedAt" = to_timestamp(${nowSec})::timestamp where "userId" = ${userId} and "revokedAt" is null`,
  ])

  return json({ success: true })
})
