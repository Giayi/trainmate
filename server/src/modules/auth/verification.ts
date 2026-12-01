import { prisma } from '../../db'
import { AppError } from '../../lib/errors'
import { createSmsCode, hashCode } from '../../lib/tokens'

const CODE_TTL_MS = 5 * 60 * 1000
const RESEND_INTERVAL_MS = 60 * 1000
const WINDOW_MS = 60 * 60 * 1000
const WINDOW_LIMIT = 5
const MAX_ATTEMPTS = 5

export type CodePurpose = 'LOGIN' | 'RESET'

export async function issueCode(phone: string, purpose: CodePurpose): Promise<{ code: string; expiresAt: Date }> {
  const now = Date.now()

  const latest = await prisma.verificationCode.findFirst({
    where: { phone, purpose, createdAt: { gt: new Date(now - RESEND_INTERVAL_MS) } },
    orderBy: { createdAt: 'desc' },
  })
  if (latest) {
    const retryAfter = Math.ceil((latest.createdAt.getTime() + RESEND_INTERVAL_MS - now) / 1000)
    throw new AppError(429, 'CODE_COOLDOWN', `发送过于频繁，请 ${retryAfter} 秒后重试`)
  }

  const windowCount = await prisma.verificationCode.count({
    where: { phone, purpose, createdAt: { gt: new Date(now - WINDOW_MS) } },
  })
  if (windowCount >= WINDOW_LIMIT) {
    throw new AppError(429, 'CODE_LIMIT', '验证码获取次数过多，请稍后再试')
  }

  await prisma.verificationCode.updateMany({
    where: { phone, purpose, consumedAt: null },
    data: { consumedAt: new Date() },
  })

  const code = createSmsCode()
  const expiresAt = new Date(now + CODE_TTL_MS)
  await prisma.verificationCode.create({
    data: { phone, purpose, codeHash: hashCode(phone, purpose, code), expiresAt },
  })

  return { code, expiresAt }
}

export async function consumeCode(phone: string, purpose: CodePurpose, code: string): Promise<void> {
  const record = await prisma.verificationCode.findFirst({
    where: { phone, purpose, consumedAt: null },
    orderBy: { createdAt: 'desc' },
  })
  if (!record) throw new AppError(400, 'CODE_NOT_FOUND', '请先获取验证码')

  const invalidate = () => prisma.verificationCode.update({ where: { id: record.id }, data: { consumedAt: new Date() } })

  if (record.expiresAt <= new Date()) {
    await invalidate()
    throw new AppError(400, 'CODE_EXPIRED', '验证码已过期，请重新获取')
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    await invalidate()
    throw new AppError(429, 'CODE_ATTEMPTS', '验证码尝试次数过多，请重新获取')
  }
  if (hashCode(phone, purpose, code) !== record.codeHash) {
    await prisma.verificationCode.update({ where: { id: record.id }, data: { attempts: record.attempts + 1 } })
    throw new AppError(400, 'CODE_INVALID', '验证码错误')
  }

  await invalidate()
}
