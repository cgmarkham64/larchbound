import type { Types } from 'mongoose'
import { PlanGear } from '../models/PlanGear'
import { Loadout } from '../models/Loadout'
import { HttpError, isDuplicateKeyError } from '../utils/routeHelpers'
import type { PackEntryInput } from '../utils/planGearInput'
import { groupGearItemIds, sharedGearOf } from '../utils/sharedGear'
import { findMyGearItems } from './gearItemService'
import type { TripLean } from './tripService'

// A finished trip is a record: opening its Gear stage must not copy in today's loadout.
const COMPLETE_STATUS = 'complete'

type ClosetItem = Awaited<ReturnType<typeof findMyGearItems>>[number]
type PackDoc = NonNullable<Awaited<ReturnType<typeof findPack>>>
type LoadoutLean = NonNullable<Awaited<ReturnType<typeof findDefaultLoadout>>>

function findPack(tripId: Types.ObjectId, sub: string) {
  return PlanGear.findOne({ tripId, sub }).lean()
}

function findDefaultLoadout(sub: string) {
  return Loadout.findOne({ ownerSub: sub, isDefault: true }).lean()
}

/** What gets frozen onto the trip: the closet item's name, category and weight as they are now. */
function snapshotOf(item: ClosetItem) {
  const { name, brand, category, weightGrams } = item.resolved
  return {
    gearItemId: item._id,
    name,
    category,
    ...(brand ? { brand } : {}),
    ...(item.product?.sidedness ? { sidedness: item.product.sidedness } : {}),
    ...(typeof item.product?.volumeL === 'number' ? { volumeL: item.product.volumeL } : {}),
    ...(weightGrams !== null ? { weightGrams } : {}),
  }
}

async function closetById(sub: string, ids: Array<Types.ObjectId | string>): Promise<Map<string, ClosetItem>> {
  const items = await findMyGearItems(sub, ids)
  return new Map(items.map((item) => [String(item._id), item]))
}

/**
 * The loadout's entries as a pack for `trip`. Entries whose closet item has
 * since been deleted are skipped, and anything already in the trip's group gear
 * comes in left home, so its weight isn't counted twice.
 */
async function packFromLoadout(trip: TripLean, sub: string, loadout: LoadoutLean) {
  const closet = await closetById(sub, loadout.items.map((e) => e.gearItemId))
  const inGroup = groupGearItemIds(sharedGearOf(trip))
  const items = loadout.items.flatMap(({ gearItemId, qty, use }) => {
    const item = closet.get(String(gearItemId))
    return item ? [{ ...snapshotOf(item), qty, use, addedForTrip: false, leftHome: inGroup.has(String(gearItemId)) }] : []
  })
  return { sourceLoadoutId: loadout._id, sourceLoadoutName: loadout.name, items }
}

/** A pack someone chose or changed themselves. */
const REVIEWED = { reviewed: true }

/** Two first opens racing (two tabs) both upsert; the loser retries as a plain update. */
async function upsertPack(tripId: Types.ObjectId, sub: string, update: Record<string, unknown>): Promise<void> {
  try {
    await PlanGear.updateOne({ tripId, sub }, update, { upsert: true })
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err
    await PlanGear.updateOne({ tripId, sub }, update)
  }
}

async function readPack(tripId: Types.ObjectId, sub: string): Promise<PackDoc> {
  const pack = await findPack(tripId, sub)
  if (!pack) throw new HttpError(500, 'Saved pack not found')
  return pack
}

/**
 * The caller's own pack for a trip they can read. The first time, it's a copy of
 * their default loadout — unless the trip is already complete, or they have none.
 */
export async function getMyGear(trip: TripLean, sub: string): Promise<PackDoc | null> {
  const existing = await findPack(trip._id, sub)
  if (existing || trip.status === COMPLETE_STATUS) return existing
  const loadout = await findDefaultLoadout(sub)
  if (!loadout) return null
  await upsertPack(trip._id, sub, { $setOnInsert: { ...(await packFromLoadout(trip, sub, loadout)), reviewed: false } })
  return readPack(trip._id, sub)
}

/** Replaces the caller's pack with a fresh copy of one of their loadouts. */
export async function packLoadout(trip: TripLean, sub: string, loadoutId: string): Promise<PackDoc> {
  const loadout = await Loadout.findOne({ _id: loadoutId, ownerSub: sub }).lean()
  if (!loadout) throw new HttpError(404, 'Loadout not found')
  await upsertPack(trip._id, sub, { $set: { ...(await packFromLoadout(trip, sub, loadout)), ...REVIEWED } })
  return readPack(trip._id, sub)
}

function addedItem(closet: Map<string, ClosetItem>, gearItemId: string) {
  const item = closet.get(gearItemId)
  if (!item) throw new HttpError(400, 'You can only pack gear from your closet')
  return { ...snapshotOf(item), addedForTrip: true }
}

/**
 * Saves the caller's pack as listed. Items already packed keep their frozen
 * name and weight; anything new is copied from the caller's closet and marked
 * as added for this trip. The client never supplies names or weights.
 */
export async function saveMyGear(trip: TripLean, sub: string, entries: PackEntryInput[]): Promise<PackDoc> {
  const current = await findPack(trip._id, sub)
  const packed = new Map((current?.items ?? []).map((item) => [String(item.gearItemId), item]))
  const closet = await closetById(sub, entries.map((e) => e.gearItemId).filter((id) => !packed.has(id)))
  const items = entries.map(({ gearItemId, qty, use, leftHome }) => ({
    ...(packed.get(gearItemId) ?? addedItem(closet, gearItemId)),
    qty, use, leftHome,
  }))
  await upsertPack(trip._id, sub, { $set: { items, ...REVIEWED } })
  return readPack(trip._id, sub)
}

/** Sets how much water the caller will carry at most. 404 if they have no pack yet. */
export async function saveMyWater(trip: TripLean, sub: string, liters: number): Promise<PackDoc> {
  const { matchedCount } = await PlanGear.updateOne({ tripId: trip._id, sub }, { $set: { waterLiters: liters, ...REVIEWED } })
  if (matchedCount === 0) throw new HttpError(404, 'No pack for this trip yet')
  return readPack(trip._id, sub)
}

/** Marks the caller's pack as looked over (they opened the Gear stage). 404 if they have none. */
export async function markGearReviewed(trip: TripLean, sub: string): Promise<void> {
  const { matchedCount } = await PlanGear.updateOne({ tripId: trip._id, sub }, { $set: REVIEWED })
  if (matchedCount === 0) throw new HttpError(404, 'No pack for this trip yet')
}

export async function deleteTripGear(tripId: string): Promise<void> {
  await PlanGear.deleteMany({ tripId })
}

export async function deleteMemberGear(tripId: string, sub: string): Promise<void> {
  await PlanGear.deleteOne({ tripId, sub })
}
