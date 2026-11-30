import type { AppInstance } from '../../types/app'
import { Type } from '@sinclair/typebox'
import { prisma } from '../../db'
import { AppError } from '../../lib/errors'
import { calculateStats, dateKey } from '../../lib/fitness'

const datePattern = '^\\d{4}-\\d{2}-\\d{2}$'

function parseDate(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError(400, 'INVALID_DATE', '日期格式必须为 YYYY-MM-DD')
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || dateKey(date) !== value) {
    throw new AppError(400, 'INVALID_DATE', '日期不存在')
  }
  return date
}

const checkinBody = Type.Object({
  workoutDone: Type.Boolean(),
  dietDone: Type.Boolean(),
  waterDone: Type.Boolean(),
  sleepDone: Type.Boolean(),
  rpe: Type.Integer({ minimum: 1, maximum: 10 }),
  weight: Type.Optional(Type.Number({ minimum: 30, maximum: 300 })),
  note: Type.String({ maxLength: 1000 }),
  duration: Type.Optional(Type.Integer({ minimum: 0, maximum: 600 })),
}, { additionalProperties: false })

export async function checkinRoutes(app: AppInstance): Promise<void> {
  app.get(
    '/me/checkins',
    {
      preHandler: [app.authenticate],
      schema: {
        querystring: Type.Object({
          from: Type.Optional(Type.String({ pattern: datePattern })),
          to: Type.Optional(Type.String({ pattern: datePattern })),
        }),
      },
    },
    async (request) => {
      const from = request.query.from ? parseDate(request.query.from) : undefined
      const to = request.query.to ? parseDate(request.query.to) : undefined
      if (from && to && from > to) throw new AppError(400, 'INVALID_RANGE', '开始日期不能晚于结束日期')

      const checkins = await prisma.checkin.findMany({
        where: {
          userId: request.user.id,
          ...(from || to
            ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
            : {}),
        },
        orderBy: { date: 'desc' },
        take: 120,
      })
      return { checkins: checkins.map((item) => ({ ...item, date: dateKey(item.date) })) }
    },
  )

  app.put(
    '/me/checkins/:date',
    {
      preHandler: [app.authenticate],
      schema: {
        params: Type.Object({ date: Type.String({ pattern: datePattern }) }),
        body: checkinBody,
      },
    },
    async (request) => {
      const date = parseDate(request.params.date)
      const data = {
        workoutDone: request.body.workoutDone,
        dietDone: request.body.dietDone,
        waterDone: request.body.waterDone,
        sleepDone: request.body.sleepDone,
        rpe: request.body.rpe,
        weight: request.body.weight,
        note: request.body.note,
        duration: request.body.duration,
        date,
      }
      const checkin = await prisma.checkin.upsert({
        where: { userId_date: { userId: request.user.id, date } },
        update: data,
        create: { userId: request.user.id, ...data },
      })
      return { checkin: { ...checkin, date: dateKey(checkin.date) } }
    },
  )

  app.get('/me/stats', { preHandler: [app.authenticate] }, async (request) => {
    const [checkins, profile] = await Promise.all([
      prisma.checkin.findMany({ where: { userId: request.user.id }, orderBy: { date: 'desc' }, take: 365 }),
      prisma.profile.findUnique({ where: { userId: request.user.id } }),
    ])
    return { stats: calculateStats(checkins, profile?.daysPerWeek ?? 4) }
  })
}
