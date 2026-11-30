import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calculateStats, calcStreak, weekCompletion, weightTrend } from '../src/lib/fitness'

const baseCheckin = {
  workoutDone: true,
  dietDone: true,
  waterDone: true,
  sleepDone: true,
  rpe: 7,
  weight: 70,
  duration: 45,
}

describe('fitness statistics', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T12:00:00.000Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('calculates the real consecutive workout streak without demo padding', () => {
    const checkins = [
      { ...baseCheckin, date: '2026-11-30' },
      { ...baseCheckin, date: '2026-11-29' },
      { ...baseCheckin, date: '2026-11-28' },
      { ...baseCheckin, date: '2026-11-27', workoutDone: false },
    ]

    expect(calcStreak(checkins)).toBe(3)
    expect(calcStreak([{ ...baseCheckin, date: '2026-11-29' }])).toBe(1)
  })

  it('keeps an active streak when today has not been checked in yet', () => {
    expect(calcStreak([
      { ...baseCheckin, date: '2026-11-29' },
      { ...baseCheckin, date: '2026-11-28' },
    ])).toBe(2)
  })

  it('aggregates weekly completion, volume, RPE and weight trend', () => {
    const stats = calculateStats([
      { ...baseCheckin, date: '2026-11-30', duration: 50, rpe: 8, weight: 69.4 },
      { ...baseCheckin, date: '2026-11-28', duration: 40, rpe: 6, weight: 70.2 },
      { ...baseCheckin, date: '2026-11-20', workoutDone: false, duration: 0, rpe: 0, weight: 71 },
    ])

    expect(stats.totalWorkouts).toBe(2)
    expect(stats.totalMinutes).toBe(90)
    expect(stats.averageRpe).toBe(7)
    expect(stats.weight).toEqual({ delta: -1.6, start: 71, end: 69.4 })
    expect(weekCompletion([
      { ...baseCheckin, date: '2026-11-30' },
      { ...baseCheckin, date: '2026-11-28' },
    ]).done).toBe(2)
    expect(weightTrend([{ ...baseCheckin, date: '2026-11-30', weight: 69.4 }]).delta).toBe(0)
  })
})
