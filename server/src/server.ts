import { buildApp } from './app'
import { env } from './env'

const app = await buildApp()

try {
  await app.listen({ port: env.port, host: '0.0.0.0' })
} catch (error) {
  app.log.error({ err: error }, 'Failed to start server')
  process.exit(1)
}
