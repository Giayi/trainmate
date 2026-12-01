import { AppError, field, json, PHONE_PATTERN, readJson, route } from '../../../_lib/core'
import { issueTokens } from '../../../_lib/auth'
import { randomId } from '../../../_lib/crypto'
import { db } from '../../../_lib/db'
import { hashPassword } from '../../../_lib/password'

export const onRequestPost = route(async ({ request, env }) => {
  const body = await readJson(request)
  const phone = field(body, 'phone', { pattern: PHONE_PATTERN })
  const password = field(body, 'password', { min: 8, max: 72 })
  const name = field(body, 'name', { min: 1, max: 30 }).trim()
  if (!name) throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')

  const sql = db(env.DATABASE_URL)
  const existing = await sql`select id from "User" where phone = ${phone} limit 1`
  if (existing.length > 0) throw new AppError(409, 'PHONE_EXISTS', '该手机号已注册')

  const userId = randomId()
  const passwordHash = await hashPassword(env.PASSWORD_PEPPER, password)
  const created = await sql`insert into "User" (id, phone, "passwordHash", name, "updatedAt") values (${userId}, ${phone}, ${passwordHash}, ${name}, to_timestamp(${Math.floor(Date.now() / 1000)})::timestamp) on conflict (phone) do nothing returning id`
  if (created.length === 0) throw new AppError(409, 'PHONE_EXISTS', '该手机号已注册')
  await sql`insert into "UserRole" ("userId", role) values (${userId}, 'STUDENT') on conflict do nothing`

  const { accessToken, cookie } = await issueTokens(env, userId, ['STUDENT'])
  return json({ accessToken, user: { id: userId, phone, name, roles: ['STUDENT'] } }, 201, { 'set-cookie': cookie })
})
