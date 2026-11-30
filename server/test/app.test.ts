import { describe, expect, it } from 'vitest'

process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = 'postgresql://trainmate:trainmate@localhost:5432/trainmate?schema=public'
process.env.JWT_ACCESS_SECRET = 'test-access-secret-with-at-least-32-characters'
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-with-at-least-32-characters'

const { buildApp } = await import('../src/app')

describe('application smoke tests', () => {
  it('serves health, public exercise catalog and protected routes', async () => {
    const app = await buildApp()
    try {
      const health = await app.inject({ method: 'GET', url: '/health' })
      expect(health.statusCode).toBe(200)
      expect(health.json()).toEqual({ status: 'ok' })

      const exercises = await app.inject({ method: 'GET', url: '/api/v1/exercises' })
      expect(exercises.statusCode).toBe(200)
      expect(exercises.json().items.length).toBeGreaterThan(0)

      const protectedProfile = await app.inject({ method: 'GET', url: '/api/v1/me/profile' })
      expect(protectedProfile.statusCode).toBe(401)
      expect(protectedProfile.json().error.code).toBe('UNAUTHORIZED')

      const accessToken = await app.jwt.sign({ sub: 'user-test', roles: ['STUDENT'] })
      const invalidCheckin = await app.inject({
        method: 'PUT',
        url: '/api/v1/me/checkins/2026-11-30',
        headers: { authorization: `Bearer ${accessToken}` },
        payload: {
          workoutDone: true,
          dietDone: true,
          waterDone: true,
          sleepDone: true,
          rpe: 'not-a-number',
          note: '',
          userId: 'another-user',
        },
      })
      expect(invalidCheckin.statusCode).toBe(400)
      expect(invalidCheckin.json().error.code).toBe('VALIDATION_ERROR')
    } finally {
      await app.close()
    }
  })
})
