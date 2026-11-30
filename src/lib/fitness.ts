import { buildPlanFromGoal } from '../data'
import type { Checkin, Profile, TrainingPlan } from '../types'

export interface BMIResult {
  value: number
  label: '偏瘦' | '标准' | '偏重' | '肥胖'
  tone: 'blue' | 'green' | 'orange' | 'red'
  range: string
  advice: string
  position: number
}

export function calcBMI(height: number, weight: number): number {
  if (!height || !weight) return 0
  return weight / Math.pow(height / 100, 2)
}

export function getBMIResult(height: number, weight: number): BMIResult {
  const value = calcBMI(height, weight)
  const position = Math.max(0, Math.min(100, ((value - 15) / (35 - 15)) * 100))
  if (value < 18.5) {
    return {
      value,
      label: '偏瘦',
      tone: 'blue',
      range: 'BMI < 18.5',
      position,
      advice: '优先保证能量与蛋白质摄入，配合力量训练增加瘦体重，不建议继续压低体重。',
    }
  }
  if (value < 24) {
    return {
      value,
      label: '标准',
      tone: 'green',
      range: '18.5 ≤ BMI < 24',
      position,
      advice: '处于亚洲成人健康区间。重点关注体脂率、腰围与力量水平，而不只是体重数字。',
    }
  }
  if (value < 28) {
    return {
      value,
      label: '偏重',
      tone: 'orange',
      range: '24 ≤ BMI < 28',
      position,
      advice: '建议以每周 0.3–0.6kg 的速度稳步减脂，保留力量训练以维持基础代谢。',
    }
  }
  return {
    value,
    label: '肥胖',
    tone: 'red',
    range: 'BMI ≥ 28',
    position,
    advice: '建议先做血压、血糖与关节评估，从低冲击有氧与饮食结构调整开始，必要时寻求医生与教练支持。',
  }
}

export function estimateBodyFat(profile: Profile): number {
  const bmi = calcBMI(profile.height, profile.weight)
  const sex = profile.gender === 'male' ? 1 : 0
  const bf = 1.2 * bmi + 0.23 * profile.age - 10.8 * sex - 5.4
  return Math.max(8, Math.min(52, bf))
}

export function calcBMR(profile: Profile): number {
  const base = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age
  return Math.round(base + (profile.gender === 'male' ? 5 : -161))
}

export function calcTDEE(profile: Profile): number {
  const factors: Record<number, number> = { 0: 1.2, 1: 1.25, 2: 1.35, 3: 1.45, 4: 1.55, 5: 1.65, 6: 1.72, 7: 1.8 }
  return Math.round(calcBMR(profile) * (factors[profile.daysPerWeek] ?? 1.45))
}

export function calcTargetCalories(profile: Profile): number {
  const tdee = calcTDEE(profile)
  const delta = profile.goal === '减脂' ? -400 : profile.goal === '增肌' ? 280 : profile.goal === '塑形' ? -180 : 0
  return Math.round(tdee + delta)
}

export function calcMacros(profile: Profile): { protein: number; carbs: number; fat: number; water: number; fiber: number } {
  const kcal = calcTargetCalories(profile)
  const proteinPerKg = profile.goal === '增肌' ? 1.8 : profile.goal === '减脂' ? 1.7 : 1.5
  const protein = Math.round(profile.weight * proteinPerKg)
  const fat = Math.round((kcal * 0.26) / 9)
  const carbs = Math.max(80, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return {
    protein,
    carbs,
    fat,
    water: Math.round(profile.weight * 35),
    fiber: Math.round((kcal / 1000) * 14),
  }
}

export function idealWeightRange(height: number): { min: number; max: number } {
  const m = height / 100
  return { min: +(18.5 * m * m).toFixed(1), max: +(23.9 * m * m).toFixed(1) }
}

export function planForProfile(
  profile: Profile,
  override?: Partial<Pick<Profile, 'goal' | 'daysPerWeek' | 'equipmentAccess' | 'level' | 'sessionMinutes'>>,
): TrainingPlan {
  const merged = { ...profile, ...override }
  return buildPlanFromGoal(
    merged.goal,
    merged.daysPerWeek,
    merged.equipmentAccess,
    merged.level,
    merged.sessionMinutes,
  )
}

export function localDateISO(date = new Date()): string {
  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export function todayISO(): string {
  return localDateISO()
}

export function dateLabelCN(date = new Date()): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(date)
}

export function shortDateCN(date = new Date()): string {
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit' }).format(date).replace('/', '.')
}

export function getLastNDays(n: number): { date: string; label: string; weekday: string; day: number }[] {
  const out = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    out.push({
      date: localDateISO(d),
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      weekday: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()],
      day: d.getDate(),
    })
  }
  return out
}

export function calcStreak(checkins: Checkin[]): number {
  const completed = new Set(checkins.filter((c) => c.workoutDone).map((c) => c.date))
  let streak = 0
  const cursor = new Date()
  // 今天还没打卡时，从昨天开始计算连续记录
  if (!completed.has(todayISO())) cursor.setDate(cursor.getDate() - 1)
  while (streak < 365) {
    const key = localDateISO(cursor)
    if (!completed.has(key)) break
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak + 6 // 演示账号的历史连续记录
}

export function weekCompletion(checkins: Checkin[], target = 4): { done: number; target: number; values: number[] } {
  const days = getLastNDays(7)
  const values = days.map((day) => (checkins.some((c) => c.date === day.date && c.workoutDone) ? 1 : 0))
  return { done: values.filter(Boolean).length, target, values }
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} 分钟`
  return `${Math.floor(min / 60)} 小时 ${min % 60} 分`
}

export function calcWeightTrend(checkins: Checkin[]): { delta: number; start?: number; end?: number } {
  const withWeight = checkins
    .filter((c) => typeof c.weight === 'number')
    .sort((a, b) => a.date.localeCompare(b.date))
  if (withWeight.length < 2) return { delta: 0 }
  const start = withWeight[0].weight!
  const end = withWeight[withWeight.length - 1].weight!
  return { delta: +(end - start).toFixed(1), start, end }
}
