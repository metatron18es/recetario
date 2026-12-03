import { Router } from 'express'
import { DEFAULT_PREFERENCES, preferencesSchema, type Preferences } from '@recetario/shared'
import { prisma } from '../lib/prisma.js'
import { requireUserId } from '../lib/auth.js'
import { sendError } from '../lib/errors.js'
import { validate } from '../lib/validate.js'

export const preferencesRouter = Router()

const toApi = (p: { tipoDieta: string; objetivoCaloricoDiario: number }) => ({
  dietType: p.tipoDieta,
  dailyCalorieGoal: p.objetivoCaloricoDiario,
})

// US-11: diet and daily calorie goal; users without saved preferences get the defaults.
preferencesRouter.get('/me/preferences', async (req, res) => {
  const usuarioId = requireUserId(req, res)
  if (usuarioId === null) return
  try {
    const row = await prisma.preferenciaNutricional.findUnique({ where: { usuarioId } })
    res.json(row ? toApi(row) : DEFAULT_PREFERENCES)
  } catch {
    sendError(res, 500, 'PREFERENCES_LOAD_FAILED')
  }
})

preferencesRouter.put(
  '/me/preferences',
  validate({ body: { schema: preferencesSchema, fallback: 'INVALID_PREFERENCES' } }),
  async (req, res) => {
    const usuarioId = requireUserId(req, res)
    if (usuarioId === null) return
    const { dietType, dailyCalorieGoal }: Preferences = req.body
    const data = { tipoDieta: dietType, objetivoCaloricoDiario: dailyCalorieGoal }
    try {
      const row = await prisma.preferenciaNutricional.upsert({
        where: { usuarioId },
        create: { usuarioId, ...data },
        update: data,
      })
      res.json(toApi(row))
    } catch {
      sendError(res, 500, 'PREFERENCES_UPDATE_FAILED')
    }
  },
)
