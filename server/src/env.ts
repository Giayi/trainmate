import { config as loadEnv } from 'dotenv'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const serverRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
loadEnv({ path: resolve(serverRoot, '.env') })

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

function secret(name: string): string {
  const value = required(name)
  if (value.length < 32) throw new Error(`${name} must contain at least 32 characters`)
  if ((process.env.NODE_ENV?.trim() || 'development') === 'production' && /replace-with-a-random/i.test(value)) {
    throw new Error(`${name} still uses the example placeholder and must be replaced in production`)
  }
  return value
}

const nodeEnv = process.env.NODE_ENV?.trim() || 'development'
const port = Number(process.env.PORT || 3001)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535')
}

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port,
  databaseUrl: required('DATABASE_URL'),
  corsOrigin: process.env.CORS_ORIGIN?.trim() || 'http://localhost:5188',
  jwtAccessSecret: secret('JWT_ACCESS_SECRET'),
  jwtRefreshSecret: secret('JWT_REFRESH_SECRET'),
  llmBaseUrl: process.env.LLM_BASE_URL?.trim() || '',
  llmApiKey: process.env.LLM_API_KEY?.trim() || '',
  llmModel: process.env.LLM_MODEL?.trim() || 'gpt-4o-mini',
} as const
