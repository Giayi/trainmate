import { AppError, type Env } from './core'
import { hashCode, createSmsCode, randomId } from './crypto'
import { db } from './db'

const CODE_TTL_SEC = 5 * 60
const RESEND_INTERVAL_SEC = 60
const WINDOW_SEC = 60 * 60
const WINDOW_LIMIT = 5
const MAX_ATTEMPTS = 5

export type CodePurpose = 'LOGIN' | 'RESET'

/**
 * 表里是 TIMESTAMP(3)（不带时区），HTTP 驱动读回来会当成本地时间，
 * 所以时间一律用 epoch 秒在 SQL 里比较，不让 JS 解析日期。
 */
export async function issueCode(env: Env, phone: string, purpose: CodePurpose): Promise<{ code: string; expiresIn: number }> {
  const sql = db(env.DATABASE_URL)
  const nowSec = Math.floor(Date.now() / 1000)

  const lastSent = await sql`select extract(epoch from max("createdAt"))::int as latest from "VerificationCode" where phone = ${phone} and purpose = ${purpose} and "createdAt" > to_timestamp(${nowSec - RESEND_INTERVAL_SEC})::timestamp`
  const latest = lastSent[0]?.latest
  if (latest) {
    throw new AppError(429, 'CODE_COOLDOWN', `发送过于频繁，请 ${Math.max(1, latest + RESEND_INTERVAL_SEC - nowSec)} 秒后重试`)
  }

  const counted = await sql`select count(*)::int as n from "VerificationCode" where phone = ${phone} and purpose = ${purpose} and "createdAt" > to_timestamp(${nowSec - WINDOW_SEC})::timestamp`
  if (Number(counted[0]?.n ?? 0) >= WINDOW_LIMIT) {
    throw new AppError(429, 'CODE_LIMIT', '验证码获取次数过多，请稍后再试')
  }

  await sql`update "VerificationCode" set "consumedAt" = to_timestamp(${nowSec})::timestamp where phone = ${phone} and purpose = ${purpose} and "consumedAt" is null`

  const code = createSmsCode()
  await sql`insert into "VerificationCode" (id, phone, purpose, "codeHash", "expiresAt") values (${randomId()}, ${phone}, ${purpose}, ${await hashCode(phone, purpose, code)}, to_timestamp(${nowSec + CODE_TTL_SEC})::timestamp)`

  return { code, expiresIn: CODE_TTL_SEC }
}

export async function consumeCode(env: Env, phone: string, purpose: CodePurpose, code: string): Promise<void> {
  const sql = db(env.DATABASE_URL)
  const nowSec = Math.floor(Date.now() / 1000)
  const rows = await sql`select id, "codeHash", attempts, "expiresAt" <= to_timestamp(${nowSec})::timestamp as expired from "VerificationCode" where phone = ${phone} and purpose = ${purpose} and "consumedAt" is null order by "createdAt" desc limit 1`
  const record = rows[0] as { id: string; codeHash: string; attempts: number; expired: boolean } | undefined
  if (!record) throw new AppError(400, 'CODE_NOT_FOUND', '请先获取验证码')

  const invalidate = () => sql`update "VerificationCode" set "consumedAt" = to_timestamp(${Math.floor(Date.now() / 1000)})::timestamp where id = ${record.id}`

  if (record.expired) {
    await invalidate()
    throw new AppError(400, 'CODE_EXPIRED', '验证码已过期，请重新获取')
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await invalidate()
    throw new AppError(429, 'CODE_ATTEMPTS', '验证码尝试次数过多，请重新获取')
  }
  if ((await hashCode(phone, purpose, code)) !== record.codeHash) {
    await sql`update "VerificationCode" set attempts = attempts + 1 where id = ${record.id}`
    throw new AppError(400, 'CODE_INVALID', '验证码错误')
  }

  await invalidate()
}
