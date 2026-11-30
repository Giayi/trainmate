import type { Profile } from '@prisma/client'
import { describe, expect, it } from 'vitest'
import { generatePlan } from '../src/modules/training/plan'

const baseProfile: Profile = {
  userId: 'user-test',
  gender: 'female',
  age: 28,
  height: 165,
  weight: 62,
  targetWeight: 58,
  bodyType: '苹果型',
  goal: 'FAT_LOSS',
  level: 'BEGINNER',
  daysPerWeek: 3,
  sessionMinutes: 45,
  equipmentAccess: 'GYM',
  dietPreference: '正常饮食',
  injury: '无',
  updatedAt: new Date('2026-11-30T00:00:00.000Z'),
}

describe('training plan generation', () => {
  it('generates a gym fat-loss plan with goal-specific repetitions', () => {
    const plan = generatePlan(baseProfile)

    expect(plan.title).toContain('减脂')
    expect(plan.source).toBe('RULE_ENGINE')
    expect(plan.days).toHaveLength(3)
    expect(plan.equipmentAccess).toBe('健身房')
    expect(plan.days[0].exercises.some((item) => item.id === 'goblet-squat' && item.reps === '12–15')).toBe(true)
  })

  it('adapts exercise selection and duration to bodyweight training', () => {
    const plan = generatePlan({
      ...baseProfile,
      goal: 'MUSCLE_GAIN',
      equipmentAccess: 'BODYWEIGHT',
      daysPerWeek: 5,
      sessionMinutes: 30,
      injury: '右膝不适',
    })

    expect(plan.days).toHaveLength(5)
    expect(plan.days[0].exercises.some((item) => item.id === 'bodyweight-squat')).toBe(true)
    expect(plan.days[0].exercises.some((item) => item.id === 'goblet-squat')).toBe(false)
    expect(plan.days[0].duration).toBe(29)
    expect(plan.aiNote).toContain('疼痛')
  })

  it('clamps weekly frequency to a safe supported range', () => {
    expect(generatePlan({ ...baseProfile, daysPerWeek: 1 }).daysPerWeek).toBe(2)
    expect(generatePlan({ ...baseProfile, daysPerWeek: 7 }).daysPerWeek).toBe(5)
  })
})
