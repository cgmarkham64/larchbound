import { Types } from 'mongoose'
import { Trip } from '../models/Trip'
import { PlanFood } from '../models/PlanFood'
import { HttpError } from '../utils/routeHelpers'
import { isPlainObject } from '../utils/isPlainObject'

// Fields of the old trip-level `planStages.food` slice that belong to one
// person. Anything else in that slice (e.g. bearCanNeed) stays shared.
const PERSONAL_FOOD_KEYS = ['meals', 'mealsLocked', 'resupplyStops', 'targets', 'resupplyFields', 'resupplyStatus'] as const

type FoodRecord = Record<string, unknown>

interface TripWithStages {
  _id: unknown
  ownerSub: string
  planStages?: unknown
}

interface LegacyTrip extends TripWithStages {
  _id: Types.ObjectId
}

function sharedFoodSlice(trip: TripWithStages): FoodRecord | undefined {
  if (!isPlainObject(trip.planStages)) return undefined
  const food = trip.planStages.food
  return isPlainObject(food) ? food : undefined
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
 * live in each person's PlanFood, and on the trip they'd be visible to every
 * collaborator.
 */
export function sharedFoodPatch(food: unknown): unknown {
  return isPlainObject(food) ? splitLegacyFood(food).shared : food
}

// Moves one trip's legacy personal food into the owner's PlanFood (never
// overwriting one they already have) and strips it from the trip.
async function migrateTripFood(trip: LegacyTrip): Promise<void> {
  const food = sharedFoodSlice(trip)
  if (!food) return
  const { personal } = splitLegacyFood(food)
  if (Object.keys(personal).length === 0) return

  await PlanFood.updateOne(
    { tripId: trip._id, sub: trip.ownerSub },
    { $setOnInsert: { data: personal } },
    { upsert: true },
  )
  const unset = Object.fromEntries(Object.keys(personal).map((k) => [`planStages.food.${k}`, '']))
  await Trip.collection.updateOne({ _id: trip._id }, { $unset: unset })
}

/**
 * Trips planned before per-person food stored the owner's meals on the trip.
 * Runs at startup, before the API takes requests. Idempotent: once every trip
 * is migrated it's one query that matches nothing.
 * Returns how many trips were migrated.
 */
export async function migrateAllLegacyFood(): Promise<number> {
  const legacy = await Trip.collection
    .find({ $or: PERSONAL_FOOD_KEYS.map((k) => ({ [`planStages.food.${k}`]: { $exists: true } })) })
    .project<LegacyTrip>({ ownerSub: 1, 'planStages.food': 1 })
    .toArray()
  for (const trip of legacy) await migrateTripFood(trip)
  return legacy.length
}

/** The caller's own food for a trip they can read — viewers plan their own food too. */
export async function getMyFood(trip: TripWithStages, sub: string): Promise<FoodRecord | null> {
  const doc = await PlanFood.findOne({ tripId: trip._id, sub }).lean()
  return isPlainObject(doc?.data) ? doc.data : null
}

export async function saveMyFood(trip: TripWithStages, sub: string, food: unknown): Promise<FoodRecord> {
  if (!isPlainObject(food)) throw new HttpError(400, 'food must be an object')
  await PlanFood.updateOne({ tripId: trip._id, sub }, { $set: { data: food } }, { upsert: true })
  return food
}

export async function deleteTripFood(tripId: string): Promise<void> {
  await PlanFood.deleteMany({ tripId })
}

export async function deleteMemberFood(tripId: string, sub: string): Promise<void> {
  await PlanFood.deleteOne({ tripId, sub })
}
