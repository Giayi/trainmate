import type { AppInstance } from '../../types/app'
import { Prisma } from '@prisma/client'
import { prisma } from '../../db'
import { AppError } from '../../lib/errors'
import { equipmentLabels, goalLabels, levelLabels, serializeProfile } from '../profile/domain'
import { generatePlan } from './plan'

function serializePlan(plan: {
  id: string
  title: string
  goal: keyof typeof goalLabels
  weeks: number
  currentWeek: number
  daysPerWeek: number
  level: keyof typeof levelLabels
  equipmentAccess: keyof typeof equipmentLabels
  days: Prisma.JsonValue
  aiNote: string
  source: string
  version: number
  generatedAt: Date
}) {
  return {
    ...plan,
    goal: goalLabels[plan.goal],
    level: levelLabels[plan.level],
    equipmentAccess: equipmentLabels[plan.equipmentAccess],
  }
}

export async function trainingRoutes(app: AppInstance): Promise<void> {
  app.get('/me/plan', { preHandler: [app.authenticate] }, async (request) => {
    const plan = await prisma.trainingPlan.findFirst({
      where: { userId: request.user.id },
      orderBy: { version: 'desc' },
    })
    if (!plan) throw new AppError(404, 'PLAN_NOT_FOUND', '尚未生成训练计划')
    return { plan: serializePlan(plan) }
  })

  app.get('/me/plans', { preHandler: [app.authenticate] }, async (request) => {
    const plans = await prisma.trainingPlan.findMany({
      where: { userId: request.user.id },
      orderBy: { version: 'desc' },
      take: 20,
    })
    return { plans: plans.map(serializePlan) }
  })

  app.post('/me/plan/generate', { preHandler: [app.authenticate] }, async (request) => {
    const profile = await prisma.profile.findUnique({ where: { userId: request.user.id } })
    if (!profile) throw new AppError(409, 'PROFILE_REQUIRED', '请先填写身体档案')

    const generated = generatePlan(profile)
    const plan = await prisma.$transaction(async (tx) => {
      const latest = await tx.trainingPlan.aggregate({
        where: { userId: request.user.id },
        _max: { version: true },
      })
      return tx.trainingPlan.create({
        data: {
          userId: request.user.id,
          title: generated.title,
          goal: profile.goal,
          weeks: generated.weeks,
          currentWeek: generated.currentWeek,
          daysPerWeek: generated.daysPerWeek,
          level: profile.level,
          equipmentAccess: profile.equipmentAccess,
          days: generated.days as unknown as Prisma.InputJsonValue,
          aiNote: generated.aiNote,
          source: 'RULE_ENGINE',
          version: (latest._max.version ?? 0) + 1,
          generatedAt: new Date(generated.generatedAt),
        },
      })
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable })

    return { plan: serializePlan(plan), profile: serializeProfile(profile) }
  })
}
