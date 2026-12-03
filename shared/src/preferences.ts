import { z } from 'zod'

// Orden de más restrictiva a más permisiva.
export const DIET_TYPES = ['Vegana', 'Vegetariana', 'Pescetariana', 'Omnívora'] as const
export const dietTypeSchema = z.enum(DIET_TYPES)
export type DietType = z.infer<typeof dietTypeSchema>

export const CALORIE_GOAL_MIN = 800
export const CALORIE_GOAL_MAX = 5000
export const DEFAULT_PREFERENCES = { dietType: 'Omnívora', dailyCalorieGoal: 2000 } as const

export const preferencesSchema = z.object({
  dietType: dietTypeSchema,
  dailyCalorieGoal: z.number().int().min(CALORIE_GOAL_MIN).max(CALORIE_GOAL_MAX),
})

export type Preferences = z.infer<typeof preferencesSchema>
