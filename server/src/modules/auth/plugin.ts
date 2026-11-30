import fp from 'fastify-plugin'
import jwt from '@fastify/jwt'
import type { FastifyJWT } from '@fastify/jwt'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { AppInstance } from '../../types/app'
import type { Role } from '@prisma/client'
import { env } from '../../env'
import { AppError } from '../../lib/errors'

async function authPlugin(app: AppInstance): Promise<void> {
  await app.register(jwt, {
    secret: env.jwtAccessSecret,
    sign: { expiresIn: '15m' },
  })

  app.decorate('authenticate', async (request: FastifyRequest) => {
    try {
      const payload = await request.jwtVerify<FastifyJWT['payload']>()
      request.user = { id: payload.sub, roles: payload.roles }
    } catch {
      throw new AppError(401, 'UNAUTHORIZED', '登录状态无效或已过期')
    }
  })
}

export async function requireCoach(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  await request.server.authenticate(request, _reply)
  if (!request.user.roles.includes('COACH')) {
    throw new AppError(403, 'FORBIDDEN', '需要教练权限')
  }
}

export default fp(authPlugin, { name: 'trainmate-auth' })
