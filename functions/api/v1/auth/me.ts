import { AppError, json, route } from '../../../_lib/core'
import { authenticate } from '../../../_lib/auth'
import { db } from '../../../_lib/db'

export const onRequestGet = route(async ({ request, env }) => {
  const auth = await authenticate(env, request)
  const sql = db(env.DATABASE_URL)
  const rows = await sql`select id, phone, name from "User" where id = ${auth.id} limit 1`
  const user = rows[0] as { id: string; phone: string; name: string } | undefined
  if (!user) throw new AppError(401, 'UNAUTHORIZED', '用户不存在')
  const roleRows = await sql`select role from "UserRole" where "userId" = ${user.id}`
  return json({ user: { ...user, roles: roleRows.map((row) => row.role as string) } })
})
