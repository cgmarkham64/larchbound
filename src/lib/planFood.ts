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

/**
 * An array whose bad elements are dropped one by one. A plain z.array(...).catch
 * would discard every element over one bad one — and the UI then saves that
 * empty list over the person's real data.
 */
function lenientArray<T extends z.ZodType>(item: T) {
  return z.array(z.unknown()).transform((entries) => entries.flatMap((entry) => {
    const parsed = item.safeParse(entry)
    return parsed.success ? [parsed.data] : []
  }))
}

// A meal day missing its number falls back to its position rather than being dropped.
function withDayNumber(entry: unknown, i: number): unknown {
  const parsed = z.record(z.string(), z.unknown()).safeParse(entry)
  return parsed.success && typeof parsed.data.n !== 'number' ? { ...parsed.data, n: i + 1 } : entry
}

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

export const storedFoodSchema = z.object({
  meals: z.preprocess(
    (v) => (Array.isArray(v) ? v.map(withDayNumber) : v),
    lenientArray(z.union([mealEntrySchema, legacyMealEntrySchema])),
  ).optional().catch(undefined),
  mealsLocked: z.boolean().optional().catch(undefined),
  resupplyStops: lenientArray(resupplyStopSchema).optional().catch(undefined),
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
