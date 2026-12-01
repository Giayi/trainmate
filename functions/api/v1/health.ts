import { json, route } from '../../_lib/core'

export const onRequestGet = route(async ({ env }) => {
  return json({
    ok: true,
    configured: Boolean(env.DATABASE_URL && env.JWT_ACCESS_SECRET && env.PASSWORD_PEPPER),
    devCode: env.AUTH_DEV_CODE === '1',
  })
})
