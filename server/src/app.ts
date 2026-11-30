import { randomUUID } from 'node:crypto'
import Fastify, { type FastifyError } from 'fastify'
import cookie from '@fastify/cookie'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox'
import { prisma } from './db'
import { env } from './env'
import { AppError } from './lib/errors'
import authPlugin from './modules/auth/plugin'
import { authRoutes } from './modules/auth/routes'
import { aiRoutes } from './modules/ai/routes'
import { checkinRoutes } from './modules/checkins/routes'
import { coachRoutes } from './modules/coach/routes'
import { contentRoutes } from './modules/content/routes'
import { notificationRoutes } from './modules/notifications/routes'
import { profileRoutes } from './modules/profile/routes'
import { trainingRoutes } from './modules/training/routes'
import type { AppInstance } from './types/app'

export async function buildApp(): Promise<AppInstance> {
  const app = Fastify({
    genReqId: () => randomUUID(),
    requestIdHeader: 'x-request-id',
    bodyLimit: 1024 * 1024,
    logger: {
      level: env.isProduction ? 'info' : 'debug',
      redact: {
        paths: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        censor: '[REDACTED]',
      },
    },
  }).withTypeProvider<TypeBoxTypeProvider>()

  await app.register(helmet, env.isProduction ? {} : { contentSecurityPolicy: false })
  await app.register(cors, { origin: env.corsOrigin, credentials: true })
  await app.register(cookie)
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' })
  if (!env.isProduction) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: '练伴 TRAINMATE API',
          description: '学员端与教练工作台后端服务',
          version: '1.0.0',
        },
        components: {
          securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
          },
        },
      },
    })
    await app.register(swaggerUi, { routePrefix: '/docs', uiConfig: { docExpansion: 'list' } })
  }
  await app.register(authPlugin)

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) },
      })
    }

    const requestError = error as FastifyError
    if (requestError.validation) {
      return reply.status(400).send({ error: { code: 'VALIDATION_ERROR', message: '请求参数校验失败' } })
    }

    const prismaCode = requestError.code
    if (prismaCode === 'P2002') {
      return reply.status(409).send({ error: { code: 'CONFLICT', message: '数据已存在或发生唯一约束冲突' } })
    }
    if (prismaCode === 'P2025') {
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: '记录不存在' } })
    }
    if (prismaCode === 'P2034') {
      return reply.status(409).send({ error: { code: 'CONCURRENT_CONFLICT', message: '并发写入冲突，请重试' } })
    }

    const statusCode = requestError.statusCode && requestError.statusCode < 500 ? requestError.statusCode : 500
    if (statusCode === 500) _request.log.error({ err: error }, 'Unhandled request error')
    return reply.status(statusCode).send({
      error: { code: statusCode === 500 ? 'INTERNAL_ERROR' : requestError.code || 'REQUEST_ERROR', message: statusCode === 500 ? '服务器内部错误' : requestError.message },
    })
  })

  app.get('/health', { schema: { response: TypeHealthResponse } }, async () => ({ status: 'ok' as const }))
  app.get('/ready', { schema: { response: TypeReadyResponse } }, async (_request, reply) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      return { status: 'ok' as const, database: 'up' as const }
    } catch (error) {
      _request.log.error({ err: error }, 'Database readiness check failed')
      return reply.status(503).send({ status: 'degraded' as const, database: 'down' as const })
    }
  })

  await app.register(authRoutes, { prefix: '/api/v1/auth' })
  await app.register(profileRoutes, { prefix: '/api/v1' })
  await app.register(trainingRoutes, { prefix: '/api/v1' })
  await app.register(checkinRoutes, { prefix: '/api/v1' })
  await app.register(contentRoutes, { prefix: '/api/v1' })
  await app.register(coachRoutes, { prefix: '/api/v1' })
  await app.register(notificationRoutes, { prefix: '/api/v1' })
  await app.register(aiRoutes, { prefix: '/api/v1' })

  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })

  return app
}

const TypeHealthResponse = {
  200: {
    type: 'object',
    required: ['status'],
    properties: { status: { type: 'string', const: 'ok' } },
  },
} as const

const TypeReadyResponse = {
  200: {
    type: 'object',
    required: ['status', 'database'],
    properties: {
      status: { type: 'string', enum: ['ok'] },
      database: { type: 'string', enum: ['up'] },
    },
  },
  503: {
    type: 'object',
    required: ['status', 'database'],
    properties: {
      status: { type: 'string', enum: ['degraded'] },
      database: { type: 'string', enum: ['down'] },
    },
  },
} as const
