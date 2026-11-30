import type { Profile } from '@prisma/client'
import { exerciseById, type ExerciseItem } from '../content/catalog'
import { equipmentLabels, goalLabels, levelLabels } from '../profile/domain'

export interface PlanExercise extends ExerciseItem {
  sets: number
  reps: string
  restSec: number
}

export interface PlanDay {
  id: string
  index: number
  weekday: string
  title: string
  subtitle: string
  focus: string
  duration: number
  kcal: number
  intensity: '低' | '中' | '中高' | '高'
  exercises: PlanExercise[]
}

export interface GeneratedPlan {
  title: string
  goal: string
  weeks: number
  currentWeek: number
  daysPerWeek: number
  level: string
  equipmentAccess: string
  days: PlanDay[]
  aiNote: string
  source: 'RULE_ENGINE'
  generatedAt: string
}

function exercise(id: string, sets: number, reps: string, restSec: number): PlanExercise {
  const item = exerciseById.get(id)
  if (!item) throw new Error(`Unknown exercise: ${id}`)
  return { ...item, sets, reps, restSec }
}

function day(
  id: string,
  weekday: string,
  title: string,
  subtitle: string,
  focus: string,
  duration: number,
  kcal: number,
  intensity: PlanDay['intensity'],
  exercises: PlanExercise[],
): Omit<PlanDay, 'index'> {
  return { id, weekday, title, subtitle, focus, duration, kcal, intensity, exercises }
}

export function generatePlan(profile: Profile): GeneratedPlan {
  const repBias = profile.goal === 'MUSCLE_GAIN' ? '8–10' : profile.goal === 'FAT_LOSS' ? '12–15' : '10–15'
  const rest = profile.goal === 'MUSCLE_GAIN' ? 90 : profile.goal === 'FITNESS' ? 45 : 60
  const warmup = exercise('joint-warmup', 1, '5 分钟', 15)
  const stretch = exercise('stretch', 1, '5 分钟', 0)

  const lower = profile.equipmentAccess === 'GYM'
    ? day('day-lower', '周一', '下肢力量 · A', '髋膝主导，建立稳定底盘', '臀腿 · 核心', 48, 420, '中高', [
        warmup,
        exercise('goblet-squat', 4, repBias, rest),
        exercise('romanian-deadlift', 4, repBias, rest),
        exercise('bulgarian-split-squat', 3, '10 / 侧', 60),
        exercise('hip-thrust', 3, '12', 60),
        exercise('plank', 3, '45 秒', 30),
        stretch,
      ])
    : day('day-lower', '周一', '下肢基础 · A', '低冲击下肢与核心稳定', '臀腿 · 核心', 42, 340, '中', [
        warmup,
        exercise('bodyweight-squat', 4, repBias, rest),
        exercise('glute-bridge', 4, '15', 45),
        exercise('dead-bug', 3, '12 / 侧', 45),
        exercise('plank', 3, '40 秒', 30),
        stretch,
      ])

  const upper = profile.equipmentAccess === 'GYM'
    ? day('day-upper', '周三', '上肢推拉 · B', '胸背平衡，改善圆肩', '胸背 · 肩臂', 46, 360, '中', [
        warmup,
        exercise('dumbbell-bench', 4, repBias, rest),
        exercise('lat-pulldown', 4, repBias, rest),
        exercise('seated-row', 3, '12', 60),
        exercise('db-shoulder-press', 3, '10', 60),
        exercise('face-pull', 3, '15', 45),
        stretch,
      ])
    : day('day-upper', '周三', '上肢基础 · B', '推拉平衡与肩胛控制', '胸背 · 肩臂', 38, 280, '中', [
        warmup,
        exercise('push-up', 4, '8–12', 60),
        exercise('seated-row', 4, '12–15', 60),
        exercise('db-shoulder-press', 3, '10', 60),
        exercise('face-pull', 3, '15', 45),
        stretch,
      ])

  const core = day('day-core', '周五', '核心 + 稳态有氧', '低冲击提升心肺基础', '核心 · 心肺', 40, 300, '中', [
    warmup,
    exercise('treadmill-walk', 1, '20 分钟', 0),
    exercise('dead-bug', 3, '12 / 侧', 45),
    exercise('side-plank', 3, '30 秒 / 侧', 30),
    exercise('plank', 3, '40 秒', 30),
    stretch,
  ])

  const full = day('day-full', '周日', '全身循环', '短间歇提高训练完成度', '全身 · 心肺', 42, 420, '高', [
    warmup,
    exercise('bodyweight-squat', 3, repBias, 45),
    exercise('push-up', 3, '10–15', 45),
    exercise('glute-bridge', 3, '15', 45),
    exercise('seated-row', 3, '12', 45),
    exercise('plank', 3, '40 秒', 30),
    stretch,
  ])

  const recovery = day('day-recovery', '周六', '低强度恢复', '散步与全身拉伸', '恢复 · 灵活性', 30, 150, '低', [
    warmup,
    exercise('treadmill-walk', 1, '20 分钟', 0),
    stretch,
  ])

  const count = Math.max(2, Math.min(5, profile.daysPerWeek))
  const ratio = Math.max(0.68, Math.min(1.35, profile.sessionMinutes / 45))
  const days = [lower, upper, core, full, recovery].slice(0, count).map((item, index) => ({
    ...item,
    index: index + 1,
    duration: Math.round(item.duration * ratio),
    kcal: Math.round(item.kcal * ratio),
  }))

  return {
    title: `${goalLabels[profile.goal]} · 4 周循环`,
    goal: goalLabels[profile.goal],
    weeks: 4,
    currentWeek: 1,
    daysPerWeek: count,
    level: levelLabels[profile.level],
    equipmentAccess: equipmentLabels[profile.equipmentAccess],
    days,
    aiNote: profile.injury && profile.injury !== '无'
      ? '计划已标记伤病限制。训练中出现疼痛应停止，并在医生或专业教练评估后调整动作。'
      : '优先保证动作质量与恢复。若连续两次 RPE 超过 8，下一次训练主动降低容量。',
    source: 'RULE_ENGINE',
    generatedAt: new Date().toISOString(),
  }
}
