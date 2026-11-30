import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import { prisma } from '../../db'
import { AppError } from '../../lib/errors'
import { serializeProfile, toProfileData } from './domain'

const profileBody = Type.Object({
  gender: Type.Union([Type.Literal('female'), Type.Literal('male')]),
  age: Type.Integer({ minimum: 14, maximum: 80 }),
  height: Type.Number({ minimum: 80, maximum: 250 }),
  weight: Type.Number({ minimum: 30, maximum: 300 }),
  targetWeight: Type.Number({ minimum: 30, maximum: 300 }),
  bodyType: Type.String({ minLength: 1, maxLength: 30 }),
  goal: Type.Union([Type.Literal('减脂'), Type.Literal('增肌'), Type.Literal('塑形'), Type.Literal('体能')]),
  level: Type.Union([Type.Literal('新手'), Type.Literal('进阶'), Type.Literal('高阶')]),
  daysPerWeek: Type.Integer({ minimum: 2, maximum: 7 }),
  sessionMinutes: Type.Integer({ minimum: 10, maximum: 180 }),
  equipmentAccess: Type.Union([Type.Literal('健身房'), Type.Literal('居家器械'), Type.Literal('徒手')]),
  dietPreference: Type.String({ maxLength: 200 }),
  injury: Type.String({ maxLength: 500 }),
})

export async function profileRoutes(app: AppInstance): Promise<void> {
  app.get('/me/profile', { preHandler: [app.authenticate] }, async (request) => {
    const profile = await prisma.profile.findUnique({ where: { userId: request.user.id } })
    if (!profile) throw new AppError(404, 'PROFILE_NOT_FOUND', '尚未填写身体档案')
    return { profile: serializeProfile(profile) }
  })

  app.put(
    '/me/profile',
    { preHandler: [app.authenticate], schema: { body: profileBody } },
    async (request) => {
      const data = toProfileData(request.body)
      const profile = await prisma.profile.upsert({
        where: { userId: request.user.id },
        update: data,
        create: { userId: request.user.id, ...data },
      })
      return { profile: serializeProfile(profile) }
    },
  )
}
