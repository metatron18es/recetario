import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  preferenciaNutricional: { findUnique: vi.fn(), upsert: vi.fn() },
}))
vi.mock('../../lib/prisma.js', () => ({ prisma: db }))

import { createApp } from '../../app.js'

const cookie = `token=${jwt.sign({ sub: '1' }, 'test-secret')}`
const put = (body: unknown) => request(createApp()).put('/api/me/preferences').set('Cookie', cookie).send(body as object)

describe('preferences', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret'
    Object.values(db.preferenciaNutricional).forEach((f) => f.mockReset())
  })

  it('requires a session', async () => {
    expect((await request(createApp()).get('/api/me/preferences')).status).toBe(401)
    expect((await request(createApp()).put('/api/me/preferences').send({ dietType: 'Vegana', dailyCalorieGoal: 2000 })).status).toBe(401)
  })

  it('returns defaults when nothing is saved', async () => {
    db.preferenciaNutricional.findUnique.mockResolvedValue(null)
    const res = await request(createApp()).get('/api/me/preferences').set('Cookie', cookie)
    expect(res.body).toEqual({ dietType: 'Omnívora', dailyCalorieGoal: 2000 })
  })

  it('returns the saved preferences', async () => {
    db.preferenciaNutricional.findUnique.mockResolvedValue({ tipoDieta: 'Vegana', objetivoCaloricoDiario: 1800 })
    const res = await request(createApp()).get('/api/me/preferences').set('Cookie', cookie)
    expect(res.body).toEqual({ dietType: 'Vegana', dailyCalorieGoal: 1800 })
  })

  it('saves valid preferences', async () => {
    db.preferenciaNutricional.upsert.mockResolvedValue({ tipoDieta: 'Vegetariana', objetivoCaloricoDiario: 2200 })
    const res = await put({ dietType: 'Vegetariana', dailyCalorieGoal: 2200 })
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ dietType: 'Vegetariana', dailyCalorieGoal: 2200 })
    expect(db.preferenciaNutricional.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { usuarioId: 1 }, update: { tipoDieta: 'Vegetariana', objetivoCaloricoDiario: 2200 } }),
    )
  })

  it.each([
    { dietType: 'Carnívora', dailyCalorieGoal: 2000 },
    { dietType: 'Vegana', dailyCalorieGoal: 100 },
    { dietType: 'Vegana', dailyCalorieGoal: 9000 },
    { dietType: 'Vegana', dailyCalorieGoal: 2000.5 },
    { dietType: 'Vegana' },
  ])('rejects %j', async (body) => {
    const res = await put(body)
    expect(res.status).toBe(400)
    expect(res.body.error.code).toBe('INVALID_PREFERENCES')
  })
})
