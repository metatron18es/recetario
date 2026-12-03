import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { requireUserId } from '../lib/auth.js'
import { sendError } from '../lib/errors.js'
import { validate } from '../lib/validate.js'

export const allergiesRouter = Router()

const toApi = (a: { id: number; nombre: string }) => ({ id: a.id, name: a.nombre })

// US-10: catalog of allergies/intolerances (public; the profile screen needs it to draw the list).
allergiesRouter.get('/allergies', async (_req, res) => {
  try {
    const rows = await prisma.alergia.findMany({ orderBy: { nombre: 'asc' } })
    res.json(rows.map(toApi))
  } catch {
    sendError(res, 500, 'ALLERGIES_LOAD_FAILED')
  }
})

allergiesRouter.get('/me/allergies', async (req, res) => {
  const usuarioId = requireUserId(req, res)
  if (usuarioId === null) return
  try {
    const rows = await prisma.usuarioAlergia.findMany({
      where: { usuarioId },
      include: { alergia: true },
      orderBy: { alergia: { nombre: 'asc' } },
    })
    res.json(rows.map((r) => toApi(r.alergia)))
  } catch {
    sendError(res, 500, 'ALLERGIES_LOAD_FAILED')
  }
})

// Replaces the user's allergies: ids from the catalog + free-text names (created in the catalog if new).
const putSchema = z.object({
  allergyIds: z.array(z.number().int().min(1)).max(50).default([]),
  custom: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
})

allergiesRouter.put(
  '/me/allergies',
  validate({ body: { schema: putSchema, fallback: 'INVALID_ALLERGIES' } }),
  async (req, res) => {
    const usuarioId = requireUserId(req, res)
    if (usuarioId === null) return
    const ids = [...new Set(req.body.allergyIds)]
    const custom = [...new Map(req.body.custom.map((n) => [n.toLowerCase(), n])).values()]
    try {
      const result = await prisma.$transaction(async (tx) => {
        if ((await tx.alergia.count({ where: { id: { in: ids } } })) !== ids.length) return null
        for (const nombre of custom) {
          const found = await tx.alergia.findFirst({ where: { nombre: { equals: nombre, mode: 'insensitive' } } })
          ids.push(found ? found.id : (await tx.alergia.create({ data: { nombre } })).id)
        }
        const finalIds = [...new Set(ids)]
        await tx.usuarioAlergia.deleteMany({ where: { usuarioId } })
        await tx.usuarioAlergia.createMany({ data: finalIds.map((alergiaId) => ({ usuarioId, alergiaId })) })
        return tx.alergia.findMany({ where: { id: { in: finalIds } }, orderBy: { nombre: 'asc' } })
      })
      if (result === null) return sendError(res, 400, 'INVALID_ALLERGIES')
      res.json(result.map(toApi))
    } catch {
      sendError(res, 500, 'ALLERGIES_UPDATE_FAILED')
    }
  },
)
