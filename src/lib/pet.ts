import type { Checkin, PetState, TrainingPlan } from '../types'
import { calcStreak, getLastNDays, localDateISO, todayISO, weekCompletion } from './fitness'

export const PET_LEVELS = [
  { level: 1, name: '幼猴', minXp: 0 },
  { level: 2, name: '小猴', minXp: 120 },
  { level: 3, name: '灵猴', minXp: 300 },
  { level: 4, name: '长尾猴', minXp: 520 },
  { level: 5, name: '齐天小圣', minXp: 800 },
  { level: 6, name: '花果山主', minXp: 1150 },
  { level: 7, name: '斗战猴王', minXp: 1550 },
  { level: 8, name: '齐天大圣', minXp: 2050 },
]

export const PET_STAGES = [
  {
    id: 'baby',
    name: '幼猴',
    subtitle: '初来乍到',
    minLevel: 1,
    desc: '刚来到练伴的小猴子，靠规律打卡慢慢熟悉你。',
    accent: '#D9A45C',
  },
  {
    id: 'spirit',
    name: '灵猴',
    subtitle: '开始黏人',
    minLevel: 3,
    desc: '已经会跟在你身后跑。训练日越规律，它越有精神。',
    accent: '#B86B3C',
  },
  {
    id: 'sage',
    name: '齐天小圣',
    subtitle: '彼此默契',
    minLevel: 5,
    desc: '能感知你的恢复状态，也会提醒你别练过头。',
    accent: '#D7A94A',
  },
  {
    id: 'king',
    name: '斗战猴王',
    subtitle: '长期主义',
    minLevel: 7,
    desc: '由数百次训练与饮食记录共同养成的稳定伙伴。',
    accent: '#D7F75B',
  },
]

export interface PetLevelInfo {
  level: number
  name: string
  minXp: number
  nextLevelXp: number
  progress: number
  stageIndex: number
}

export interface PetSnapshot {
  baseXp: number
  totalXp: number
  levelInfo: PetLevelInfo
  stage: (typeof PET_STAGES)[number]
  streak: number
  weekDone: number
  weekTarget: number
  totalWorkouts: number
  totalMinutes: number
  todayWorkout: boolean
  todayDiet: boolean
  mood: number
  energy: number
  fullness: number
  bond: number
  speech: string
  nextStage?: (typeof PET_STAGES)[number]
}

export interface PetTask {
  id: string
  period: 'daily' | 'weekly'
  periodKey: string
  title: string
  description: string
  progress: number
  target: number
  unit: string
  xp: number
  bananas: number
  claimed: boolean
  complete: boolean
}

export function calcBasePetXp(checkins: Checkin[]): number {
  const workouts = checkins.filter((item) => item.workoutDone)
  const minutes = checkins.reduce((sum, item) => sum + (item.duration ?? 0), 0)
  const dietDays = checkins.filter((item) => item.dietDone).length
  const waterDays = checkins.filter((item) => item.waterDone).length
  const sleepDays = checkins.filter((item) => item.sleepDone).length
  const streak = calcStreak(checkins)
  return Math.round(
    workouts.length * 45 + minutes * 0.5 + dietDays * 12 + waterDays * 4 + sleepDays * 3 + streak * 8,
  )
}

export function getPetLevelInfo(totalXp: number): PetLevelInfo {
  let current = PET_LEVELS[0]
  for (const item of PET_LEVELS) {
    if (totalXp >= item.minXp) current = item
  }
  const index = PET_LEVELS.findIndex((item) => item.level === current.level)
  const next = PET_LEVELS[index + 1]
  return {
    level: current.level,
    name: current.name,
    minXp: current.minXp,
    nextLevelXp: next?.minXp ?? current.minXp,
    progress: next ? Math.min(100, Math.round(((totalXp - current.minXp) / (next.minXp - current.minXp)) * 100)) : 100,
    stageIndex: current.level >= 7 ? 3 : current.level >= 5 ? 2 : current.level >= 3 ? 1 : 0,
  }
}

function weekPeriodKey(): string {
  const date = new Date()
  const day = date.getDay() || 7
  date.setDate(date.getDate() - (day - 1))
  return `week-${localDateISO(date)}`
}

export function getPetTasks(pet: PetState, checkins: Checkin[], plan: TrainingPlan): PetTask[] {
  const today = todayISO()
  const todayRecord = checkins.find((item) => item.date === today)
  const week = weekCompletion(checkins, plan.daysPerWeek)
  const last7 = getLastNDays(7).map((day) => day.date)
  const weekCheckins = checkins.filter((item) => last7.includes(item.date))
  const weekMinutes = weekCheckins.reduce((sum, item) => sum + (item.duration ?? 0), 0)
  const dietDays = weekCheckins.filter((item) => item.dietDone).length
  const streak = calcStreak(checkins)
  const dayKey = today
  const weekKey = weekPeriodKey()
  const claimedDaily = pet.claimedTasks[dayKey] ?? []
  const claimedWeekly = pet.claimedTasks[weekKey] ?? []
  const petName = pet.name?.trim() || '小猴'

  const make = (
    id: string,
    period: 'daily' | 'weekly',
    periodKey: string,
    claimedList: string[],
    title: string,
    description: string,
    progress: number,
    target: number,
    unit: string,
    xp: number,
    bananas: number,
  ): PetTask => {
    const safeProgress = Math.min(target, Math.max(0, progress))
    return {
      id,
      period,
      periodKey,
      title,
      description,
      progress: safeProgress,
      target,
      unit,
      xp,
      bananas,
      claimed: claimedList.includes(id),
      complete: safeProgress >= target,
    }
  }

  return [
    make(
      'daily-workout',
      'daily',
      dayKey,
      claimedDaily,
      '完成一次训练',
      `让${petName}吃到今天的“训练香蕉”`,
      todayRecord?.workoutDone ? 1 : 0,
      1,
      '次',
      30,
      6,
    ),
    make(
      'daily-minutes',
      'daily',
      dayKey,
      claimedDaily,
      '累计训练 30 分钟',
      '不追求强度，先让身体动起来',
      todayRecord?.duration ?? 0,
      30,
      '分钟',
      22,
      5,
    ),
    make(
      'daily-diet',
      'daily',
      dayKey,
      claimedDaily,
      '规律饮食打卡',
      '三餐有记录，蛋白质吃够',
      todayRecord?.dietDone ? 1 : 0,
      1,
      '天',
      18,
      4,
    ),
    make(
      'daily-water',
      'daily',
      dayKey,
      claimedDaily,
      '饮水达标',
      `今天的${petName}也需要补水`,
      todayRecord?.waterDone ? 1 : 0,
      1,
      '天',
      12,
      3,
    ),
    make(
      'weekly-workouts',
      'weekly',
      weekKey,
      claimedWeekly,
      '本周完成 4 次训练',
      '稳定的训练频率比一次练到吐更重要',
      week.done,
      4,
      '次',
      60,
      14,
    ),
    make(
      'weekly-minutes',
      'weekly',
      weekKey,
      claimedWeekly,
      '本周累计 120 分钟',
      '把碎片时间也算进训练里',
      weekMinutes,
      120,
      '分钟',
      50,
      12,
    ),
    make(
      'weekly-diet',
      'weekly',
      weekKey,
      claimedWeekly,
      '本周 4 天饮食达标',
      '规律饮食会让恢复速度更稳定',
      dietDays,
      4,
      '天',
      45,
      10,
    ),
    make(
      'weekly-streak',
      'weekly',
      weekKey,
      claimedWeekly,
      '连续打卡 7 天',
      `${petName}最喜欢长期主义的人`,
      streak,
      7,
      '天',
      70,
      16,
    ),
  ]
}

export function getPetSnapshot(pet: PetState, checkins: Checkin[], plan: TrainingPlan): PetSnapshot {
  const baseXp = calcBasePetXp(checkins)
  const totalXp = baseXp + pet.bonusXp
  const levelInfo = getPetLevelInfo(totalXp)
  const stage = PET_STAGES[levelInfo.stageIndex]
  const nextStage = PET_STAGES[levelInfo.stageIndex + 1]
  const today = todayISO()
  const todayRecord = checkins.find((item) => item.date === today)
  const week = weekCompletion(checkins, plan.daysPerWeek)
  const workouts = checkins.filter((item) => item.workoutDone)
  const totalMinutes = checkins.reduce((sum, item) => sum + (item.duration ?? 0), 0)
  const streak = calcStreak(checkins)
  const lastFed = pet.lastFedAt ? new Date(pet.lastFedAt).getTime() : 0
  const hoursSinceFed = lastFed ? (Date.now() - lastFed) / 3600000 : 6
  const fullness = clamp(
    56 + (todayRecord?.dietDone ? 12 : 0) + (todayRecord?.waterDone ? 6 : 0) - Math.min(22, hoursSinceFed * 1.8),
    18,
    100,
  )
  const mood = clamp(
    58 +
      (todayRecord?.workoutDone ? 14 : 0) +
      (todayRecord?.dietDone ? 8 : 0) +
      (streak >= 3 ? 6 : -4) +
      (pet.bond - 60) * 0.12,
    28,
    100,
  )
  const energy = clamp(
    42 +
      week.done * 9 +
      (todayRecord?.sleepDone ? 8 : 0) +
      Math.min(14, pet.bond * 0.14) +
      levelInfo.stageIndex * 2,
    20,
    100,
  )

  const petName = pet.name?.trim() || '小猴'
  let speech: string
  if (!todayRecord) {
    speech = `今天还没有打卡，${petName}有点没精神。完成一次 20 分钟训练，就能让它开心起来。`
  } else if (todayRecord.workoutDone && !todayRecord.dietDone) {
    speech = `训练完成！但今天蛋白质还没记录，${petName}想和你一起补点优质蛋白。`
  } else if (todayRecord.workoutDone && todayRecord.dietDone) {
    speech = `训练和饮食都完成啦。${petName}今天超有精神，尾巴都翘起来了。`
  } else if (todayRecord.dietDone) {
    speech = '饮食记录很棒！再陪我动一动，今天的香蕉就齐了。'
  } else {
    speech = `慢慢来，先完成一件小事。${petName}会一直在这里等你。`
  }

  return {
    baseXp,
    totalXp,
    levelInfo,
    stage,
    nextStage,
    streak,
    weekDone: week.done,
    weekTarget: plan.daysPerWeek,
    totalWorkouts: workouts.length,
    totalMinutes,
    todayWorkout: Boolean(todayRecord?.workoutDone),
    todayDiet: Boolean(todayRecord?.dietDone),
    mood,
    energy,
    fullness,
    bond: pet.bond,
    speech,
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, value)))
}

export function getMoodLabel(value: number): string {
  if (value >= 86) return '超开心'
  if (value >= 70) return '有精神'
  if (value >= 52) return '还不错'
  if (value >= 38) return '有点饿'
  return '需要陪伴'
}
