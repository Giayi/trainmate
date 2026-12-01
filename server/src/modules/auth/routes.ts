import type { FastifyReply } from 'fastify'
import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import type { Role } from '@prisma/client'
import { prisma } from '../../db'
import { env } from '../../env'
import { AppError } from '../../lib/errors'
import { hashPassword, verifyPassword } from '../../lib/password'
import { createRefreshToken, hashRefreshToken } from '../../lib/tokens'
import { consumeCode, issueCode } from './verification'

const roleSchema = Type.Union([Type.Literal('STUDENT'), Type.Literal('COACH'), Type.Literal('ADMIN')])
const userSchema = Type.Object({
  id: Type.String(),
  phone: Type.String(),
  name: Type.String(),
  roles: Type.Array(roleSchema),
})

const credentialsSchema = {
  phone: Type.String({ pattern: '^1[3-9]\\d{9}$' }),
  password: Type.String({ minLength: 8, maxLength: 72 }),
}

const codeSchema = Type.String({ pattern: '^\\d{6}$' })

const refreshCookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  // 前端与 API 跨站部署（如 Cloudflare Pages → 容器平台）时，浏览器只在 SameSite=None 下携带刷新 Cookie
  sameSite: (env.isProduction ? 'none' : 'lax') as 'none' | 'lax',
  path: '/api/v1/auth',
}

function setRefreshCookie(reply: FastifyReply, token: string) {
  reply.setCookie('refresh_token', token, {
    ...refreshCookieOptions,
    maxAge: 30 * 24 * 60 * 60,
  })
}

async function issueTokens(app: AppInstance, reply: FastifyReply, userId: string, roles: Role[]) {
  const accessToken = await app.jwt.sign({ sub: userId, roles })
  const refreshToken = createRefreshToken()
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  await prisma.refreshToken.create({
    data: { userId, tokenHash: hashRefreshToken(refreshToken), expiresAt },
  })

  setRefreshCookie(reply, refreshToken)
  return accessToken
}

function serializeUser(user: { id: string; phone: string; name: string; roles: { role: Role }[] }) {
  return { id: user.id, phone: user.phone, name: user.name, roles: user.roles.map((item) => item.role) }
}

export async function authRoutes(app: AppInstance): Promise<void> {
  app.post(
    '/register',
    {
      schema: {
        body: Type.Object({ ...credentialsSchema, name: Type.String({ minLength: 1, maxLength: 30 }) }),
        response: { 201: Type.Object({ accessToken: Type.String(), user: userSchema }) },
      },
    },
    async (request, reply) => {
      const existing = await prisma.user.findUnique({ where: { phone: request.body.phone } })
      if (existing) throw new AppError(409, 'PHONE_EXISTS', '该手机号已注册')

      const passwordHash = await hashPassword(request.body.password)
      const user = await prisma.user.create({
        data: {
          phone: request.body.phone,
          name: request.body.name,
          passwordHash,
          roles: { create: { role: 'STUDENT' } },
        },
        include: { roles: true },
      })

      const accessToken = await issueTokens(app, reply, user.id, ['STUDENT'])
      return reply.status(201).send({ accessToken, user: serializeUser(user) })
    },
  )

  app.post(
    '/login',
    {
      schema: {
        body: Type.Object(credentialsSchema),
        response: { 200: Type.Object({ accessToken: Type.String(), user: userSchema }) },
      },
    },
    async (request, reply) => {
      const user = await prisma.user.findUnique({
        where: { phone: request.body.phone },
        include: { roles: true },
      })
      if (!user || !(await verifyPassword(user.passwordHash, request.body.password))) {
        throw new AppError(401, 'INVALID_CREDENTIALS', '手机号或密码错误')
      }

      const roles = user.roles.map((item) => item.role)
      const accessToken = await issueTokens(app, reply, user.id, roles)
      return { accessToken, user: serializeUser(user) }
    },
  )

  app.post(
    '/send-code',
    {
      schema: {
        body: Type.Object({
          phone: credentialsSchema.phone,
          purpose: Type.Union([Type.Literal('LOGIN'), Type.Literal('RESET')]),
        }),
        response: { 202: Type.Object({ expiresIn: Type.Integer(), devCode: Type.Optional(Type.String()) }) },
      },
    },
    async (request, reply) => {
      const { phone, purpose } = request.body
      if (purpose === 'RESET') {
        const existing = await prisma.user.findUnique({ where: { phone }, select: { id: true } })
        if (!existing) throw new AppError(404, 'PHONE_NOT_REGISTERED', '该手机号未注册')
      }

      const { code, expiresAt } = await issueCode(phone, purpose)
      if (env.isProduction) {
        request.log.info({ phone, purpose }, 'Verification code issued')
      } else {
        request.log.info({ phone, purpose, code }, 'Verification code issued (development)')
      }

      return reply.status(202).send({
        expiresIn: Math.max(1, Math.round((expiresAt.getTime() - Date.now()) / 1000)),
        ...(env.isProduction ? {} : { devCode: code }),
      })
    },
  )

  app.post(
    '/login-by-code',
    {
      schema: {
        body: Type.Object({ phone: credentialsSchema.phone, code: codeSchema }),
        response: { 200: Type.Object({ accessToken: Type.String(), user: userSchema }) },
      },
    },
    async (request, reply) => {
      const { phone, code } = request.body
      await consumeCode(phone, 'LOGIN', code)

      let user = await prisma.user.findUnique({ where: { phone }, include: { roles: true } })
      if (!user) {
        // 验证码登录即注册：密码为随机占位，用户可通过找回密码设置自己的密码
        user = await prisma.user.create({
          data: {
            phone,
            name: `学员${phone.slice(-4)}`,
            passwordHash: await hashPassword(createRefreshToken()),
            roles: { create: { role: 'STUDENT' } },
          },
          include: { roles: true },
        })
      }

      const roles = user.roles.map((item) => item.role)
      const accessToken = await issueTokens(app, reply, user.id, roles)
      return { accessToken, user: serializeUser(user) }
    },
  )

  app.post(
    '/reset-password',
    {
      schema: {
        body: Type.Object({
          phone: credentialsSchema.phone,
          code: codeSchema,
          password: Type.String({ minLength: 8, maxLength: 72 }),
        }),
        response: { 200: Type.Object({ success: Type.Boolean() }) },
      },
    },
    async (request) => {
      const { phone, code, password } = request.body
      const user = await prisma.user.findUnique({ where: { phone }, select: { id: true } })
      if (!user) throw new AppError(404, 'PHONE_NOT_REGISTERED', '该手机号未注册')

      await consumeCode(phone, 'RESET', code)
      const passwordHash = await hashPassword(password)
      await prisma.$transaction([
        prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
        prisma.refreshToken.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
      ])
      return { success: true }
    },
  )

  app.post(
    '/refresh',
    {
      schema: {
        response: { 200: Type.Object({ accessToken: Type.String() }) },
      },
    },
    async (request, reply) => {
      const token = request.cookies.refresh_token
      if (!token) throw new AppError(401, 'REFRESH_REQUIRED', '缺少刷新凭证')

      const stored = await prisma.refreshToken.findUnique({
        where: { tokenHash: hashRefreshToken(token) },
        include: { user: { include: { roles: true } } },
      })
      if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
        reply.clearCookie('refresh_token', refreshCookieOptions)
        throw new AppError(401, 'REFRESH_INVALID', '刷新凭证无效或已过期')
      }

      const roles = stored.user.roles.map((item) => item.role)
      const accessToken = await app.jwt.sign({ sub: stored.userId, roles })
      const refreshToken = createRefreshToken()
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      const rotated = await prisma.$transaction(async (tx) => {
        const result = await tx.refreshToken.updateMany({
          where: { id: stored.id, revokedAt: null, expiresAt: { gt: new Date() } },
          data: { revokedAt: new Date() },
        })
        if (result.count !== 1) return false
        await tx.refreshToken.create({
          data: { userId: stored.userId, tokenHash: hashRefreshToken(refreshToken), expiresAt },
        })
        return true
      })
      if (!rotated) {
        reply.clearCookie('refresh_token', refreshCookieOptions)
        throw new AppError(401, 'REFRESH_INVALID', '刷新凭证已失效，请重新登录')
      }
      setRefreshCookie(reply, refreshToken)
      return { accessToken }
    },
  )

  // 不强制 access token 有效：即使令牌过期，用户也应能清理刷新凭证
  app.post('/logout', async (request, reply) => {
    const token = request.cookies.refresh_token
    if (token) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashRefreshToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      })
    }
    reply.clearCookie('refresh_token', refreshCookieOptions)
    return { success: true }
  })

  app.get(
    '/me',
    { preHandler: [app.authenticate], schema: { response: { 200: Type.Object({ user: userSchema }) } } },
    async (request) => {
      const user = await prisma.user.findUnique({
        where: { id: request.user.id },
        include: { roles: true },
      })
      if (!user) throw new AppError(401, 'UNAUTHORIZED', '用户不存在')
      return { user: serializeUser(user) }
    },
  )
}
