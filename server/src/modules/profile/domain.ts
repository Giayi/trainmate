import type { EquipmentAccess, Goal, Level, Profile } from '@prisma/client'

export const goalLabels: Record<Goal, string> = {
  FAT_LOSS: '减脂',
  MUSCLE_GAIN: '增肌',
  SHAPING: '塑形',
  FITNESS: '体能',
}

export const levelLabels: Record<Level, string> = {
  BEGINNER: '新手',
  INTERMEDIATE: '进阶',
  ADVANCED: '高阶',
}

export const equipmentLabels: Record<EquipmentAccess, string> = {
  GYM: '健身房',
  HOME: '居家器械',
  BODYWEIGHT: '徒手',
}

export function goalFromLabel(label: string): Goal {
  const entry = Object.entries(goalLabels).find(([, value]) => value === label)
  if (!entry) throw new Error(`Unsupported goal: ${label}`)
  return entry[0] as Goal
}

export function levelFromLabel(label: string): Level {
  const entry = Object.entries(levelLabels).find(([, value]) => value === label)
  if (!entry) throw new Error(`Unsupported level: ${label}`)
  return entry[0] as Level
}

export function equipmentFromLabel(label: string): EquipmentAccess {
  const entry = Object.entries(equipmentLabels).find(([, value]) => value === label)
  if (!entry) throw new Error(`Unsupported equipment access: ${label}`)
  return entry[0] as EquipmentAccess
}

export interface ProfileInput {
  gender: 'female' | 'male'
  age: number
  height: number
  weight: number
  targetWeight: number
  bodyType: string
  goal: string
  level: string
  daysPerWeek: number
  sessionMinutes: number
  equipmentAccess: string
  dietPreference: string
  injury: string
}

export function toProfileData(input: ProfileInput) {
  return {
    gender: input.gender,
    age: input.age,
    height: input.height,
    weight: input.weight,
    targetWeight: input.targetWeight,
    bodyType: input.bodyType,
    goal: goalFromLabel(input.goal),
    level: levelFromLabel(input.level),
    daysPerWeek: input.daysPerWeek,
    sessionMinutes: input.sessionMinutes,
    equipmentAccess: equipmentFromLabel(input.equipmentAccess),
    dietPreference: input.dietPreference,
    injury: input.injury,
  }
}

export function serializeProfile(profile: Profile) {
  return {
    ...profile,
    goal: goalLabels[profile.goal],
    level: levelLabels[profile.level],
    equipmentAccess: equipmentLabels[profile.equipmentAccess],
  }
}
