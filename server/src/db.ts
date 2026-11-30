import { PrismaClient } from '@prisma/client'
import { env } from './env'

export const prisma = new PrismaClient({
  datasources: { db: { url: env.databaseUrl } },
  log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
})
