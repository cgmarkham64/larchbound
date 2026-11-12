import { Types } from 'mongoose'
import { Trip } from '../models/Trip'
import { PlanFood } from '../models/PlanFood'
import { runOnce } from './migrationService'
import { HttpError } from '../utils/routeHelpers'
import { isPlainObject } from '../utils/isPlainObject'
import type { TripTargetsReset } from '../utils/tripTargetsInput'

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

const LEGACY_FOOD_MIGRATION_ID = 'legacy-trip-food-to-plan-food'

interface LegacyMove {
  tripId: Types.ObjectId
  ownerSub: string
  personal: FoodRecord
}

function legacyMoveFor(trip: LegacyTrip): LegacyMove | null {
  const food = sharedFoodSlice(trip)
  if (!food) return null
  const { personal } = splitLegacyFood(food)
  return Object.keys(personal).length > 0 ? { tripId: trip._id, ownerSub: trip.ownerSub, personal } : null
}

// Copies each owner's legacy food into their PlanFood (never overwriting one
// they already have), then strips it from the trips — copy first, so a failed
// copy never leaves the food deleted.
async function applyLegacyMoves(moves: LegacyMove[]): Promise<void> {
  if (moves.length === 0) return
  await PlanFood.bulkWrite(moves.map(({ tripId, ownerSub, personal }) => ({
    updateOne: { filter: { tripId, sub: ownerSub }, update: { $setOnInsert: { data: personal } }, upsert: true },
  })))
  await Trip.collection.bulkWrite(moves.map(({ tripId, personal }) => ({
    updateOne: {
      filter: { _id: tripId },
      update: { $unset: Object.fromEntries(Object.keys(personal).map((k) => [`planStages.food.${k}`, ''])) },
    },
  })))
}

/**
 * Trips planned before per-person food stored the owner's meals on the trip.
 * Runs once at startup, before the API takes requests; a completion marker
 * skips it on later restarts. Safe to skip: trip updates strip personal food
 * keys and reject dotted paths, so no new legacy food can appear.
 * Returns how many trips were migrated.
 */
export function migrateAllLegacyFood(): Promise<number> {
  return runOnce(LEGACY_FOOD_MIGRATION_ID, async () => {
    const legacy = await Trip.collection
      .find({ $or: PERSONAL_FOOD_KEYS.map((k) => ({ [`planStages.food.${k}`]: { $exists: true } })) })
      .project<LegacyTrip>({ ownerSub: 1, 'planStages.food': 1 })
      .toArray()
    const moves = legacy.map(legacyMoveFor).filter((m): m is LegacyMove => m !== null)
    await applyLegacyMoves(moves)
    return moves.length
  })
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

// ─── Trip targets vs. account defaults ────────────────────────────────────────

const FINISHED_STATUSES = ['wrap-up', 'complete']
// Trip dates are stored as UTC midnight; a day's slack keeps a trip ending
// today counted as upcoming in every time zone.
const UPCOMING_GRACE_MS = 86_400_000 // one day

export interface TripTargets {
  tripId: string
  title: string
  startDate: Date
  targets: FoodRecord
}

async function savedTargetsByTrip(sub: string): Promise<Map<string, FoodRecord>> {
  const rows = await PlanFood.find({ sub, 'data.targets': { $type: 'object' } }).select('tripId data.targets').lean()
  return new Map(rows.flatMap((row) => {
    const targets: unknown = isPlainObject(row.data) ? row.data.targets : undefined
    return isPlainObject(targets) ? [[String(row.tripId), targets] as const] : []
  }))
}

/**
 * The caller's upcoming trips whose Food stage saved targets of its own, soonest
 * first — the ones a change to their account defaults wouldn't reach.
 */
export async function listUpcomingTripTargets(sub: string, now = new Date()): Promise<TripTargets[]> {
  const targetsByTrip = await savedTargetsByTrip(sub)
  if (targetsByTrip.size === 0) return []
  const trips = await Trip.find({
    _id: { $in: [...targetsByTrip.keys()] },
    $or: [{ ownerSub: sub }, { 'sharedWith.sub': sub }, { sharedWith: sub }],
    status: { $nin: FINISHED_STATUSES },
    endDate: { $gte: new Date(now.getTime() - UPCOMING_GRACE_MS) },
  }).select('title startDate').sort({ startDate: 1 }).lean()
  return trips.map((trip) => ({
    tripId: String(trip._id),
    title: trip.title,
    startDate: trip.startDate,
    targets: targetsByTrip.get(String(trip._id)) ?? {},
  }))
}

/** Clears the caller's own targets on those trips, so they follow the account defaults again. */
export async function resetTripTargets(sub: string, { tripIds, fields }: TripTargetsReset): Promise<void> {
  await PlanFood.updateMany(
    { sub, tripId: { $in: tripIds } },
    { $unset: Object.fromEntries(fields.map((field) => [`data.targets.${field}`, ''])) },
  )
}
