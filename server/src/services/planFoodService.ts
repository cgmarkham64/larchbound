import { Types } from 'mongoose'
import { Trip } from '../models/Trip'
import { PlanFood } from '../models/PlanFood'
import { HttpError } from '../utils/routeHelpers'

// Fields of the old trip-level `planStages.food` slice that belong to one
// person. Anything else in that slice (e.g. bearCanNeed) stays shared.
const PERSONAL_FOOD_KEYS = ['meals', 'mealsLocked', 'resupplyStops', 'targets', 'resupplyFields', 'resupplyStatus'] as const

type FoodRecord = Record<string, unknown>

interface TripWithStages {
  _id: unknown
  ownerSub: string
  planStages?: unknown
}

export function isFoodRecord(value: unknown): value is FoodRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function sharedFoodSlice(trip: TripWithStages): FoodRecord | undefined {
  if (!isFoodRecord(trip.planStages)) return undefined
  const food = trip.planStages.food
  return isFoodRecord(food) ? food : undefined
}

function splitLegacyFood(food: FoodRecord): { personal: FoodRecord; shared: FoodRecord } {
  const personal: FoodRecord = {}
  const shared: FoodRecord = {}
  for (const [key, value] of Object.entries(food)) {
    if ((PERSONAL_FOOD_KEYS as readonly string[]).includes(key)) personal[key] = value
    else shared[key] = value
  }
  return { personal, shared }
}

/**
 * The shared part of a `planStages.food` patch. Personal keys are dropped: they
 * live in each person's PlanFood, and anything written to the trip would be
 * deleted by the next migrateLegacyFood without being saved anywhere.
 */
export function sharedFoodPatch(food: unknown): unknown {
  return isFoodRecord(food) ? splitLegacyFood(food).shared : food
}

/**
 * Trips planned before per-person food stored the owner's meals on the trip.
 * Moves them into the owner's PlanFood doc and strips them from the trip, so
 * collaborators never see them. No-op (no DB calls) once migrated.
 */
export async function migrateLegacyFood<T extends TripWithStages>(trip: T): Promise<T> {
  const food = sharedFoodSlice(trip)
  if (!food) return trip
  const { personal, shared } = splitLegacyFood(food)
  if (Object.keys(personal).length === 0) return trip

  await PlanFood.updateOne(
    { tripId: trip._id, sub: trip.ownerSub },
    { $setOnInsert: { data: personal } },
    { upsert: true },
  )
  const unset = Object.fromEntries(Object.keys(personal).map((k) => [`planStages.food.${k}`, '']))
  await Trip.collection.updateOne({ _id: new Types.ObjectId(String(trip._id)) }, { $unset: unset })

  const planStages = isFoodRecord(trip.planStages) ? trip.planStages : {}
  return { ...trip, planStages: { ...planStages, food: shared } }
}

/** The caller's own food for a trip they can read — viewers plan their own food too. */
export async function getMyFood(trip: TripWithStages, sub: string): Promise<FoodRecord | null> {
  await migrateLegacyFood(trip)
  const doc = await PlanFood.findOne({ tripId: trip._id, sub }).lean()
  return isFoodRecord(doc?.data) ? doc.data : null
}

export async function saveMyFood(trip: TripWithStages, sub: string, food: unknown): Promise<FoodRecord> {
  if (!isFoodRecord(food)) throw new HttpError(400, 'food must be an object')
  await migrateLegacyFood(trip)
  await PlanFood.updateOne({ tripId: trip._id, sub }, { $set: { data: food } }, { upsert: true })
  return food
}

export async function deleteTripFood(tripId: string): Promise<void> {
  await PlanFood.deleteMany({ tripId })
}

export async function deleteMemberFood(tripId: string, sub: string): Promise<void> {
  await PlanFood.deleteOne({ tripId, sub })
}
