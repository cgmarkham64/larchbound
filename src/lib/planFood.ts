import { z } from 'zod'
import { api } from './api'
import type { MyFoodData } from '../components/plan/types'

// The server stores each person's food as an opaque blob, possibly in an older
// shape (meals as plain strings, a single resupply address). The schema is
// lenient on purpose: a bad leaf value falls back to a default rather than
// failing the whole Food stage, but a value the UI would crash on never gets
// through.
const num = z.number().catch(0)
const str = z.string().catch('')
const optionalNum = z.number().optional().catch(undefined)
const resupplyStatus = z.enum(['unconfirmed', 'shipped'])

const mealItemSchema = z.object({
  id: z.string().catch(() => crypto.randomUUID()),
  name: str, kcal: num, proteinG: num, fatG: num, carbsG: num, weightOz: num,
  qty: optionalNum,
  lookupNote: z.string().optional().catch(undefined),
})
const slotItems = z.array(mealItemSchema).catch([])

const mealEntrySchema = z.object({
  n: z.number(),
  items: z.object({ breakfast: slotItems, lunch: slotItems, dinner: slotItems, snacks: slotItems }),
})

/** Meals saved before itemised slots: one free-text string per slot. */
const legacyMealEntrySchema = z.object({
  n: z.number(),
  breakfast: str, lunch: str, dinner: str, snacks: str,
  kcal: num, weightOz: optionalNum,
})

const resupplyStopSchema = z.object({
  id: z.string(),
  name: str, resupplyDay: str, shipBy: str, daysInBox: str, holdAddress: str,
  status: resupplyStatus.catch('unconfirmed'),
})

const storedFoodSchema = z.object({
  meals: z.array(z.union([mealEntrySchema, legacyMealEntrySchema])).optional().catch(undefined),
  mealsLocked: z.boolean().optional().catch(undefined),
  resupplyStops: z.array(resupplyStopSchema).optional().catch(undefined),
  targets: z.object({ calories: str, protein: str, fat: str, carbs: str }).optional().catch(undefined),
  // Single-stop resupply, from before multi-stop.
  resupplyFields: z.record(z.string(), z.string()).optional().catch(undefined),
  resupplyStatus: resupplyStatus.optional().catch(undefined),
})

/** The caller's food as stored — any field may be missing or in a legacy shape. */
export type StoredFood = z.infer<typeof storedFoodSchema>

const myFoodResponseSchema = z.object({ food: storedFoodSchema.nullable() })

export async function fetchMyFood(tripId: string): Promise<StoredFood | null> {
  const { data } = await api.get<unknown>(`/api/trips/${tripId}/food`)
  return myFoodResponseSchema.parse(data).food
}

export async function saveMyFood(tripId: string, food: MyFoodData): Promise<void> {
  await api.put(`/api/trips/${tripId}/food`, { food })
}
