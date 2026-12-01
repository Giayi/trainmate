import { CODE_PATTERN, field, json, PHONE_PATTERN, readJson, route } from '../../../_lib/core'
import { issueTokens } from '../../../_lib/auth'
import { createRefreshToken, randomId } from '../../../_lib/crypto'
import { db } from '../../../_lib/db'
import { hashPassword } from '../../../_lib/password'
import { consumeCode } from '../../../_lib/verification'

export const onRequestPost = route(async ({ request, env }) => {
  const body = await readJson(request)
  const phone = field(body, 'phone', { pattern: PHONE_PATTERN })
  const code = field(body, 'code', { pattern: CODE_PATTERN })
  await consumeCode(env, phone, 'LOGIN', code)

  const sql = db(env.DATABASE_URL)
  let user = (await sql`select id, name from "User" where phone = ${phone} limit 1`)[0]

  if (!user) {
    // 验证码登录即注册：密码留随机占位，用户可通过找回密码设置自己的密码
    const nowSec = Math.floor(Date.now() / 1000)
    const placeholder = await hashPassword(env.PASSWORD_PEPPER, createRefreshToken())
    user = (
      await sql`insert into "User" (id, phone, "passwordHash", name, "updatedAt") values (${randomId()}, ${phone}, ${placeholder}, ${`学员${phone.slice(-4)}`}, to_timestamp(${nowSec})::timestamp) returning id, name`
    )[0]
    // 同号码并发首登时唯一索引会拦下第二条，退回去读先写进去的那行
    if (!user) user = (await sql`select id, name from "User" where phone = ${phone} limit 1`)[0]
  }

  const userId = user.id as string
  await sql`insert into "UserRole" ("userId", role) values (${userId}, 'STUDENT') on conflict do nothing`
  const roleRows = await sql`select role from "UserRole" where "userId" = ${userId}`
  const roles = roleRows.map((row) => row.role as string)

  const { accessToken, cookie } = await issueTokens(env, userId, roles)
  return json({ accessToken, user: { id: userId, phone, name: user.name, roles } }, 200, { 'set-cookie': cookie })
})
