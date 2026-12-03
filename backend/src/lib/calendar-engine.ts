import { DIET_TYPES, MEAL_TYPES, type DietType, type MealType } from '@recetario/shared'
import { recipeKcal } from './nutrition.js'

export const DEFAULT_MAX_REPEATS = 2
export const MAX_REPEATS_LIMIT = 7

export const WEEK_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const

export interface EngineRecipe {
  id: number
  mealType: MealType
  ingredients: {
    cantidad: number
    unidad: string
    ingrediente: {
      calorias100g: number
      dietaMinima: string
      validado: boolean
      alergiaIds: number[]
    }
  }[]
}

export interface CalendarEntry {
  day: (typeof WEEK_DAYS)[number]
  mealType: MealType
  recipeId: number
}

export type CalendarResult =
  | { ok: true; entries: CalendarEntry[]; dailyKcal: number[]; repeatedRecipeIds: number[] }
  | { ok: false; missingMealTypes: MealType[] }

const dietRank = (d: string) => {
  const i = DIET_TYPES.indexOf(d as DietType)
  return i === -1 ? DIET_TYPES.length : i // unknown diet: treated as the most permissive requirement
}

// A recipe is eligible when every ingredient is validated, fits the user's diet and carries no
// declared allergen of the user.
export function isEligible(recipe: EngineRecipe, diet: DietType, allergyIds: ReadonlySet<number>): boolean {
  const userRank = DIET_TYPES.indexOf(diet)
  return (
    recipe.ingredients.length > 0 &&
    recipe.ingredients.every(
      ({ ingrediente: i }) =>
        i.validado && dietRank(i.dietaMinima) <= userRank && !i.alergiaIds.some((a) => allergyIds.has(a)),
    )
  )
}

// US-12: one recipe per meal type and day. Each day is filled greedily: every meal aims at an equal
// share of the kcal still missing to reach the goal, so the daily total stays close to the goal.
// Ties are broken by rotating through the candidates with the day index (deterministic).
// US-13: a recipe is used at most `maxRepeats` times per week. When every candidate of a meal type
// has reached the cap, completing the calendar wins over variety: the cap is relaxed for that meal
// and the recipe ids that exceeded it are returned in `repeatedRecipeIds` so the caller can warn.
export function generateCalendar(
  recipes: EngineRecipe[],
  prefs: { diet: DietType; dailyKcalGoal: number; allergyIds: number[]; maxRepeats?: number },
): CalendarResult {
  const maxRepeats = prefs.maxRepeats ?? DEFAULT_MAX_REPEATS
  const allergyIds = new Set(prefs.allergyIds)
  const pool = new Map<MealType, { id: number; kcal: number }[]>(MEAL_TYPES.map((m) => [m, []]))
  for (const r of recipes) {
    if (isEligible(r, prefs.diet, allergyIds)) pool.get(r.mealType)?.push({ id: r.id, kcal: recipeKcal(r.ingredients) })
  }
  const missingMealTypes = MEAL_TYPES.filter((m) => pool.get(m)!.length === 0)
  if (missingMealTypes.length > 0) return { ok: false, missingMealTypes }

  const uses = new Map<number, number>()
  const repeated = new Set<number>()
  const entries: CalendarEntry[] = []
  const dailyKcal: number[] = []
  WEEK_DAYS.forEach((day, dayIndex) => {
    let total = 0
    MEAL_TYPES.forEach((mealType, mealIndex) => {
      const target = (prefs.dailyKcalGoal - total) / (MEAL_TYPES.length - mealIndex)
      const all = pool.get(mealType)!
      const fresh = all.filter((c) => (uses.get(c.id) ?? 0) < maxRepeats)
      const candidates = fresh.length > 0 ? fresh : all
      let best = candidates[dayIndex % candidates.length]
      for (let k = 0; k < candidates.length; k++) {
        const c = candidates[(dayIndex + k) % candidates.length]
        if (Math.abs(c.kcal - target) < Math.abs(best.kcal - target)) best = c
      }
      const count = (uses.get(best.id) ?? 0) + 1
      uses.set(best.id, count)
      if (count > maxRepeats) repeated.add(best.id)
      total += best.kcal
      entries.push({ day, mealType, recipeId: best.id })
    })
    dailyKcal.push(total)
  })
  return { ok: true, entries, dailyKcal, repeatedRecipeIds: [...repeated] }
}
