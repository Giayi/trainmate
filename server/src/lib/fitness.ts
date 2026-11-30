export interface FitnessProfile {
  gender: 'female' | 'male'
  age: number
  height: number
  weight: number
  goal: string
  daysPerWeek: number
}

export interface CheckinMetric {
  date: Date | string
  workoutDone: boolean
  dietDone: boolean
  waterDone: boolean
  sleepDone: boolean
  rpe: number
  weight?: number | null
  duration?: number | null
}

export function calcBMI(height: number, weight: number): number {
  return weight / Math.pow(height / 100, 2)
}

export function calcBMR(profile: FitnessProfile): number {
  const base = 10 * profile.weight + 6.25 * profile.height - 5 * profile.age
  return Math.round(base + (profile.gender === 'male' ? 5 : -161))
}

export function calcTDEE(profile: FitnessProfile): number {
  const factors: Record<number, number> = { 2: 1.35, 3: 1.45, 4: 1.55, 5: 1.65, 6: 1.72, 7: 1.8 }
  return Math.round(calcBMR(profile) * (factors[profile.daysPerWeek] ?? 1.45))
}

export function calcTargetCalories(profile: FitnessProfile): number {
  const delta = profile.goal === '减脂' ? -400 : profile.goal === '增肌' ? 280 : profile.goal === '塑形' ? -180 : 0
  return Math.round(calcTDEE(profile) + delta)
}

export function calcMacros(profile: FitnessProfile) {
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

export function dateKey(value: Date | string): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10)
}

export function todayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

export function shiftDate(date: Date, days: number): Date {
  const next = new Date(date)
  next.setUTCDate(next.getUTCDate() + days)
  return next
}

export function calcStreak(checkins: CheckinMetric[]): number {
  const completed = new Set(checkins.filter((item) => item.workoutDone).map((item) => dateKey(item.date)))
  let cursor = new Date(`${todayKey()}T00:00:00.000Z`)
  if (!completed.has(todayKey())) cursor = shiftDate(cursor, -1)

  let streak = 0
  while (completed.has(dateKey(cursor)) && streak < 365) {
    streak += 1
    cursor = shiftDate(cursor, -1)
  }
  return streak
}

export function weekCompletion(checkins: CheckinMetric[], target = 4) {
  const completed = new Set(checkins.filter((item) => item.workoutDone).map((item) => dateKey(item.date)))
  const today = new Date(`${todayKey()}T00:00:00.000Z`)
  const values = Array.from({ length: 7 }, (_, index) => completed.has(dateKey(shiftDate(today, index - 6))) ? 1 : 0)
  return { done: values.filter(Boolean).length, target, values }
}

export function weightTrend(checkins: CheckinMetric[]) {
  const points = checkins
    .filter((item): item is CheckinMetric & { weight: number } => typeof item.weight === 'number')
    .sort((a, b) => dateKey(a.date).localeCompare(dateKey(b.date)))
  if (points.length < 2) return { delta: 0, start: points[0]?.weight, end: points.at(-1)?.weight }
  return {
    delta: +(points.at(-1)!.weight - points[0].weight).toFixed(1),
    start: points[0].weight,
    end: points.at(-1)!.weight,
  }
}

export function calculateStats(checkins: CheckinMetric[], target = 4) {
  const workouts = checkins.filter((item) => item.workoutDone)
  return {
    streak: calcStreak(checkins),
    week: weekCompletion(checkins, target),
    totalWorkouts: workouts.length,
    totalMinutes: workouts.reduce((sum, item) => sum + (item.duration ?? 0), 0),
    averageRpe: workouts.length
      ? +(workouts.reduce((sum, item) => sum + item.rpe, 0) / workouts.length).toFixed(1)
      : 0,
    weight: weightTrend(checkins),
  }
}
