import { Router } from 'express'
import { DEFAULT_PREFERENCES, type DietType } from '@recetario/shared'
import { prisma } from '../lib/prisma.js'
import { requireUserId } from '../lib/auth.js'
import { sendError } from '../lib/errors.js'
import { z } from 'zod'
import { validate } from '../lib/validate.js'
import { MAX_REPEATS_LIMIT, generateCalendar } from '../lib/calendar-engine.js'

export const calendarRouter = Router()

// Monday (UTC, 00:00) of the current week.
function weekStart(now = new Date()): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d
}

// US-12: generates and saves the weekly calendar from every recipe in the app (they are public).
const generateBody = z
  .object({ maxRepeats: z.number().int().min(1).max(MAX_REPEATS_LIMIT).optional() })
  .default({})

calendarRouter.post('/me/calendar/generate', validate({ body: { schema: generateBody, fallback: 'INVALID_MAX_REPEATS' } }), async (req, res) => {
  const usuarioId = requireUserId(req, res)
  if (usuarioId === null) return
  try {
    const [pref, allergies, recipes] = await Promise.all([
      prisma.preferenciaNutricional.findUnique({ where: { usuarioId } }),
      prisma.usuarioAlergia.findMany({ where: { usuarioId } }),
      prisma.receta.findMany({
        include: { ingredientes: { include: { ingrediente: { include: { alergiasDe: true } } } } },
      }),
    ])
    const result = generateCalendar(
      recipes.map((r) => ({
        id: r.id,
        mealType: r.tipoComida,
        ingredients: r.ingredientes.map((ri) => ({
          cantidad: ri.cantidad,
          unidad: ri.unidad,
          ingrediente: {
            calorias100g: ri.ingrediente.calorias100g,
            dietaMinima: ri.ingrediente.dietaMinima,
            validado: ri.ingrediente.validado,
            alergiaIds: ri.ingrediente.alergiasDe.map((a) => a.alergiaId),
          },
        })),
      })),
      {
        diet: (pref?.tipoDieta ?? DEFAULT_PREFERENCES.dietType) as DietType,
        dailyKcalGoal: pref?.objetivoCaloricoDiario ?? DEFAULT_PREFERENCES.dailyCalorieGoal,
        allergyIds: allergies.map((a) => a.alergiaId),
        maxRepeats: req.body.maxRepeats,
      },
    )
    if (!result.ok) {
      return sendError(res, 422, 'CALENDAR_NOT_ENOUGH_RECIPES', { missingMealTypes: result.missingMealTypes })
    }
    const fechaInicio = weekStart()
    await prisma.$transaction([
      prisma.calendarioSemanal.deleteMany({ where: { usuarioId, fechaInicio } }),
      prisma.calendarioSemanal.create({
        data: {
          usuarioId,
          fechaInicio,
          entradas: {
            create: result.entries.map((e) => ({ diaSemana: e.day, tipoComida: e.mealType, recetaId: e.recipeId })),
          },
        },
      }),
    ])
    res.status(201).json({
      startDate: fechaInicio.toISOString().slice(0, 10),
      entries: result.entries,
      dailyKcal: result.dailyKcal,
      repeatedRecipeIds: result.repeatedRecipeIds,
    })
  } catch {
    sendError(res, 500, 'CALENDAR_GENERATE_FAILED')
  }
})
