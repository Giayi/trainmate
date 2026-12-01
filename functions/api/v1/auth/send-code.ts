import { AppError, field, json, PHONE_PATTERN, readJson, route } from '../../../_lib/core'
import { db } from '../../../_lib/db'
import { issueCode, type CodePurpose } from '../../../_lib/verification'

export const onRequestPost = route(async ({ request, env }) => {
  const body = await readJson(request)
  const phone = field(body, 'phone', { pattern: PHONE_PATTERN })
  const purpose = body.purpose
  if (purpose !== 'LOGIN' && purpose !== 'RESET') {
    throw new AppError(400, 'VALIDATION_ERROR', '请求参数校验失败')
  }

  if (purpose === 'RESET') {
    const rows = await db(env.DATABASE_URL)`select id from "User" where phone = ${phone} limit 1`
    if (rows.length === 0) throw new AppError(404, 'PHONE_NOT_REGISTERED', '该手机号未注册')
  }

  const { code, expiresIn } = await issueCode(env, phone, purpose as CodePurpose)
  console.log(`verification code issued: ${phone.slice(0, 3)}****${phone.slice(-4)} (${purpose})`)

  return json(
    {
      expiresIn,
      ...(env.AUTH_DEV_CODE === '1' ? { devCode: code } : {}),
    },
    202,
  )
})
