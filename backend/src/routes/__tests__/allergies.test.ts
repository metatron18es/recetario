import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
  alergia: { findMany: vi.fn(), count: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
  usuarioAlergia: { findMany: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() },
  $transaction: vi.fn(),
}))
vi.mock('../../lib/prisma.js', () => ({ prisma: db }))

import { createApp } from '../../app.js'

const cookie = `token=${jwt.sign({ sub: '1' }, 'test-secret')}`
const put = (body: unknown) => request(createApp()).put('/api/me/allergies').set('Cookie', cookie).send(body as object)

describe('allergies', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'test-secret'
    Object.values(db.alergia).forEach((f) => f.mockReset())
    Object.values(db.usuarioAlergia).forEach((f) => f.mockReset())
    db.$transaction.mockReset().mockImplementation((cb) => cb(db))
    db.alergia.count.mockResolvedValue(1)
    db.alergia.findFirst.mockResolvedValue(null)
    db.alergia.create.mockResolvedValue({ id: 9, nombre: 'Kiwi' })
    db.alergia.findMany.mockResolvedValue([{ id: 3, nombre: 'Frutos secos' }])
  })

  it('lists the public catalog', async () => {
    const res = await request(createApp()).get('/api/allergies')
    expect(res.body).toEqual([{ id: 3, name: 'Frutos secos' }])
  })

  it('requires a session for the user allergies', async () => {
    expect((await request(createApp()).get('/api/me/allergies')).status).toBe(401)
    expect((await request(createApp()).put('/api/me/allergies').send({})).status).toBe(401)
  })

  it('returns the user allergies', async () => {
    db.usuarioAlergia.findMany.mockResolvedValue([{ alergia: { id: 3, nombre: 'Frutos secos' } }])
    const res = await request(createApp()).get('/api/me/allergies').set('Cookie', cookie)
    expect(res.body).toEqual([{ id: 3, name: 'Frutos secos' }])
  })

  it('replaces allergies and creates new custom ones', async () => {
    const res = await put({ allergyIds: [3, 3], custom: ['Kiwi', 'kiwi'] })
    expect(res.status).toBe(200)
    expect(db.alergia.create).toHaveBeenCalledTimes(1)
    expect(db.usuarioAlergia.deleteMany).toHaveBeenCalledWith({ where: { usuarioId: 1 } })
    expect(db.usuarioAlergia.createMany).toHaveBeenCalledWith({
      data: [{ usuarioId: 1, alergiaId: 3 }, { usuarioId: 1, alergiaId: 9 }],
    })
  })

  it('reuses an existing allergy typed as free text', async () => {
    db.alergia.findFirst.mockResolvedValue({ id: 3, nombre: 'Frutos secos' })
    await put({ custom: ['frutos SECOS'] })
    expect(db.alergia.create).not.toHaveBeenCalled()
  })

  it('rejects unknown ids and bad bodies', async () => {
    db.alergia.count.mockResolvedValue(0)
    expect((await put({ allergyIds: [99] })).body.error.code).toBe('INVALID_ALLERGIES')
    expect((await put({ custom: [''] })).status).toBe(400)
    expect((await put({ allergyIds: ['x'] })).status).toBe(400)
    expect(db.usuarioAlergia.createMany).not.toHaveBeenCalled()
  })
})
