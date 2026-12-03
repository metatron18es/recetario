import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MEAL_TYPES } from '@recetario/shared'

const db = vi.hoisted(() => ({
  preferenciaNutricional: { findUnique: vi.fn() },
  usuarioAlergia: { findMany: vi.fn() },
  receta: { findMany: vi.fn() },
  calendarioSemanal: { deleteMany: vi.fn(), create: vi.fn() },
  $transaction: vi.fn(),
}))
vi.mock('../../lib/prisma.js', () => ({ prisma: db }))

import { createApp } from '../../app.js'

const cookie = `token=${jwt.sign({ sub: '1' }, 'test-secret')}`
const row = (id: number, tipoComida: string) => ({
  id,
  tipoComida,
  ingredientes: [
    { cantidad: 400, unidad: 'g', ingrediente: { calorias100g: 100, dietaMinima: 'Vegana', validado: true, alergiasDe: [] } },
  ],
})
const post = () => request(createApp()).post('/api/me/calendar/generate').set('Cookie', cookie)

describe('POST /api/me/calendar/generate', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret'
    db.preferenciaNutricional.findUnique.mockResolvedValue(null)
    db.usuarioAlergia.findMany.mockResolvedValue([])
    db.$transaction.mockResolvedValue([])
  })

  it('requires a session', async () => {
    expect((await request(createApp()).post('/api/me/calendar/generate')).status).toBe(401)
  })

  it('generates and saves the calendar', async () => {
    db.receta.findMany.mockResolvedValue(MEAL_TYPES.map((m, i) => row(i + 1, m)))
    const res = await post()
    expect(res.status).toBe(201)
    expect(res.body.entries).toHaveLength(35)
    expect(res.body.dailyKcal).toEqual(Array(7).fill(2000))
    expect(db.$transaction).toHaveBeenCalled()
  })

  it('answers 422 with the missing meal types', async () => {
    db.receta.findMany.mockResolvedValue([row(1, 'Desayuno')])
    const res = await post()
    expect(res.status).toBe(422)
    expect(res.body.error.code).toBe('CALENDAR_NOT_ENOUGH_RECIPES')
    expect(res.body.error.missingMealTypes).toContain('Cena')
  })

  it('rejects an invalid maxRepeats', async () => {
    db.receta.findMany.mockResolvedValue(MEAL_TYPES.map((m, i) => row(i + 1, m)))
    const res = await post().send({ maxRepeats: 0 })
    expect(res.status).toBe(400)
    expect(res.body.code ?? res.body.error?.code).toBe('INVALID_MAX_REPEATS')
  })

  it('reports repeated recipes when there are not enough', async () => {
    db.receta.findMany.mockResolvedValue(MEAL_TYPES.map((m, i) => row(i + 1, m)))
    const res = await post().send({ maxRepeats: 3 })
    expect(res.status).toBe(201)
    expect(res.body.repeatedRecipeIds).toHaveLength(5)
  })
})
