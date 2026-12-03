import { describe, expect, it } from 'vitest'
import { MEAL_TYPES, type MealType } from '@recetario/shared'
import { generateCalendar, isEligible, type EngineRecipe } from '../calendar-engine.js'

const recipe = (
  id: number,
  mealType: MealType,
  grams: number,
  o: { diet?: string; allergy?: number[]; validated?: boolean } = {},
): EngineRecipe => ({
  id,
  mealType,
  ingredients: [
    {
      cantidad: grams,
      unidad: 'g',
      ingrediente: { calorias100g: 100, dietaMinima: o.diet ?? 'Vegana', validado: o.validated ?? true, alergiaIds: o.allergy ?? [] },
    },
  ],
})

// 5 meals of 400 kcal = 2000 kcal/day
const base = MEAL_TYPES.map((m, i) => recipe(i + 1, m, 400))
const prefs = { diet: 'Omnívora' as const, dailyKcalGoal: 2000, allergyIds: [] }

describe('generateCalendar', () => {
  it('fills 7 days × 5 meals and hits the goal', () => {
    const r = generateCalendar(base, prefs)
    expect(r.ok && r.entries).toHaveLength(35)
    expect(r.ok && r.dailyKcal).toEqual(Array(7).fill(2000))
  })

  it('excludes recipes with the user allergens', () => {
    const rs = [...base, recipe(99, 'Cena', 400, { allergy: [4] })]
    const r = generateCalendar(rs, { ...prefs, allergyIds: [4] })
    expect(r.ok && r.entries.some((e) => e.recipeId === 99)).toBe(false)
  })

  it('excludes recipes that do not fit the diet', () => {
    expect(isEligible(recipe(1, 'Cena', 100, { diet: 'Pescetariana' }), 'Vegetariana', new Set())).toBe(false)
    expect(isEligible(recipe(1, 'Cena', 100, { diet: 'Vegetariana' }), 'Pescetariana', new Set())).toBe(true)
  })

  it('excludes recipes with unvalidated ingredients', () => {
    expect(isEligible(recipe(1, 'Cena', 100, { validated: false }), 'Omnívora', new Set())).toBe(false)
  })

  it('picks the recipe closest to the remaining kcal', () => {
    const rs = [...base, recipe(50, 'Cena', 100), recipe(51, 'Cena', 700)]
    const r = generateCalendar(rs, { ...prefs, dailyKcalGoal: 2300 })
    expect(r.ok && r.entries.find((e) => e.mealType === 'Cena')?.recipeId).toBe(51)
  })

  it('reports the meal types without eligible recipes', () => {
    const r = generateCalendar(base.filter((x) => x.mealType !== 'Cena'), prefs)
    expect(r).toEqual({ ok: false, missingMealTypes: ['Cena'] })
  })

  describe('variety (US-13)', () => {
    const pool = MEAL_TYPES.flatMap((m, i) => [recipe(i * 10 + 1, m, 400), recipe(i * 10 + 2, m, 400), recipe(i * 10 + 3, m, 400), recipe(i * 10 + 4, m, 400)])
    const uses = (r: ReturnType<typeof generateCalendar>) => {
      const c = new Map<number, number>()
      if (r.ok) for (const e of r.entries) c.set(e.recipeId, (c.get(e.recipeId) ?? 0) + 1)
      return c
    }

    it('never exceeds maxRepeats when there are enough recipes', () => {
      const r = generateCalendar(pool, { ...prefs, maxRepeats: 2 })
      expect(Math.max(...uses(r).values())).toBeLessThanOrEqual(2)
      expect(r.ok && r.repeatedRecipeIds).toEqual([])
    })

    it('completes the calendar and reports the repeats when recipes are not enough', () => {
      const r = generateCalendar(base, { ...prefs, maxRepeats: 2 })
      expect(r.ok && r.entries).toHaveLength(35)
      expect(r.ok && r.repeatedRecipeIds.sort()).toEqual([1, 2, 3, 4, 5])
    })
  })
})
