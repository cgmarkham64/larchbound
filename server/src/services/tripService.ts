import { Types } from 'mongoose'
import { Trip } from '../models/Trip'
import { UserProfile } from '../models/UserProfile'
import { HttpError } from '../utils/routeHelpers'
import { isPlainObject } from '../utils/isPlainObject'
import { sharedFoodPatch } from './planFoodService'
import { parseWaypoints } from '../utils/waypoints'
import { withPendingInvites } from './pendingInviteService'
import { runOnce } from './migrationService'

// Keys allowed under planStages — also guards the `planStages.<key>` update
// paths against client-supplied dots or `$` operators.
const STAGE_IDS = ['route', 'weather', 'permits', 'food', 'gear', 'depart', 'journal'] as const
const EDIT_ROLE = 'edit'

// Mixed fields written via the driver: Mongoose's set() recursively casts array
// elements and mangles nested GeoJSON { type } keys.
const DIRECT_WRITE_FIELDS = ['gpxTracks', 'waypoints'] as const

export type SharedEntry = { sub: string; role: string }

export interface TripLean extends Record<string, unknown> {
  _id: unknown
  ownerSub: string
  sharedWith: Array<SharedEntry | string>
}

export function normalizeShared(sw: Array<SharedEntry | string>): SharedEntry[] {
  return (sw ?? []).map((e) => (typeof e === 'string' ? { sub: e, role: 'edit' } : e))
}

export function partySizeFor(trip: { sharedWith: Array<SharedEntry | string> }): number {
  return normalizeShared(trip.sharedWith).length + 1
}

export function canRead(
  trip: { ownerSub: string; sharedWith: Array<SharedEntry | string> },
  sub: string,
): boolean {
  return trip.ownerSub === sub || normalizeShared(trip.sharedWith).some((e) => e.sub === sub)
}

export function canWrite(
  trip: { ownerSub: string; sharedWith: Array<SharedEntry | string> },
  sub: string,
): boolean {
  return trip.ownerSub === sub || normalizeShared(trip.sharedWith).some((e) => e.sub === sub && e.role === EDIT_ROLE)
}

export async function populateTripUsers(trip: TripLean) {
  const entries = normalizeShared(trip.sharedWith)
  const toFetch = [...new Set([...entries.map((e) => e.sub), trip.ownerSub].filter(Boolean))]
  const users = toFetch.length
    ? await UserProfile.find({ sub: { $in: toFetch } })
        .select('sub name')
        .lean<{ sub: string; name: string }[]>()
    : []
  const owner = users.find((u) => u.sub === trip.ownerSub)
  return {
    ...trip,
    ownerName: owner?.name ?? 'Unknown',
    sharedWith: entries.map((entry) => {
      const u = users.find((u) => u.sub === entry.sub)
      return { sub: entry.sub, name: u?.name ?? 'Unknown', role: entry.role }
    }),
  }
}

export async function fetchTripForRead(tripId: string, sub: string, populate?: string): Promise<TripLean> {
  const query = Trip.findById(tripId)
  if (populate) query.populate(populate)
  const trip = (await query.lean()) as TripLean | null
  if (!trip) throw new HttpError(404, 'Trip not found')
  if (!canRead(trip, sub)) throw new HttpError(403, 'Forbidden')
  return trip
}

/** Owner or a collaborator with the edit role. */
export async function fetchTripForEdit(tripId: string, sub: string): Promise<TripLean> {
  const trip = await fetchTripForRead(tripId, sub)
  if (!canWrite(trip, sub)) throw new HttpError(403, 'Forbidden')
  return trip
}

export async function fetchTripForOwner(tripId: string, sub: string): Promise<TripLean> {
  const trip = (await Trip.findById(tripId).lean()) as TripLean | null
  if (!trip) throw new HttpError(404, 'Trip not found')
  if (trip.ownerSub !== sub) throw new HttpError(403, 'Forbidden')
  return trip
}

/** Lists the caller's owned + shared trips — shared in either sharedWith shape. */
export async function listTripsForUser(sub: string) {
  const trips = await Trip.find({ $or: [{ ownerSub: sub }, { 'sharedWith.sub': sub }, { sharedWith: sub }] })
    .populate('loadoutId')
    .lean<TripLean[]>()
  return withPendingInvites(await Promise.all(trips.map(populateTripUsers)), sub)
}

export async function getTripForUser(tripId: string, sub: string) {
  const trip = await fetchTripForRead(tripId, sub, 'loadoutId')
  const [withInvites] = await withPendingInvites([await populateTripUsers(trip)], sub)
  return withInvites
}

// Each stage is written to its own path so editors working on different stages
// don't overwrite each other — the client only sends the stages that changed.
function stagePatchUpdate(planStages: unknown): Record<string, unknown> {
  if (planStages === undefined) return {}
  if (!isPlainObject(planStages)) throw new HttpError(400, 'planStages must be an object')
  const update: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(planStages)) {
    if (!(STAGE_IDS as readonly string[]).includes(key)) throw new HttpError(400, `Unknown plan stage: ${key}`)
    update[`planStages.${key}`] = key === 'food' ? sharedFoodPatch(value) : value
  }
  return update
}

// trip.set() treats a dotted key as a path, so `"planStages.food.meals"` would
// get past the stage-key check and the personal-food stripping above.
function rejectPathKeys(body: Record<string, unknown>) {
  const bad = Object.keys(body).find((k) => k.includes('.') || k.startsWith('$'))
  if (bad) throw new HttpError(400, `Invalid field: ${bad}`)
}

function directFieldUpdate(body: Record<string, unknown>): Record<string, unknown> {
  const update = Object.fromEntries(DIRECT_WRITE_FIELDS.filter((f) => f in body).map((f) => [f, body[f]]))
  if ('waypoints' in update) update.waypoints = parseWaypoints(update.waypoints)
  return update
}

export async function createTrip(sub: string, body: Record<string, unknown>) {
  rejectPathKeys(body)
  const waypoints = 'waypoints' in body ? { waypoints: parseWaypoints(body.waypoints) } : {}
  return Trip.create({ ...body, ...waypoints, ownerSub: sub, sharedWith: [] })
}

export async function updateTrip(tripId: string, sub: string, body: Record<string, unknown>) {
  const trip = await Trip.findById(tripId)
  if (!trip) throw new HttpError(404, 'Not found')
  if (!canWrite(trip, sub)) throw new HttpError(403, 'Forbidden')

  // Validate the stage patch before writing anything, so a bad key can't leave a half-applied update.
  rejectPathKeys(body)
  const { planStages, ...rest } = body
  const directUpdate = { ...directFieldUpdate(body), ...stagePatchUpdate(planStages) }
  for (const f of DIRECT_WRITE_FIELDS) delete rest[f]
  delete rest.ownerSub
  if (trip.ownerSub !== sub) delete rest.sharedWith
  trip.set(rest)
  if ('gpxPlanned' in rest) trip.markModified('gpxPlanned')
  await trip.save()

  if (Object.keys(directUpdate).length > 0) {
    await Trip.collection.updateOne({ _id: trip._id }, { $set: directUpdate })
  }

  const result = await Trip.findById(trip._id).populate('loadoutId').lean<TripLean>()
  if (!result) throw new HttpError(500, 'Internal server error')
  return populateTripUsers(result)
}
/**
 * Drops a member from sharedWith in either shape (legacy bare sub or
 * { sub, role }) — a `$pull: { sharedWith: { sub } }` misses the bare form and
 * would leave a removed member with access. `$literal` keeps a sub that starts
 * with `$` from being read as a field path.
 */
export async function removeMember(tripId: Types.ObjectId, sub: string): Promise<void> {
  const notMember = { $and: [{ $ne: ['$$this', { $literal: sub }] }, { $ne: ['$$this.sub', { $literal: sub }] }] }
  await Trip.collection.updateOne(
    { _id: tripId },
    [{ $set: { sharedWith: { $filter: { input: '$sharedWith', cond: notMember } } } }],
  )
}

const LEGACY_SHARED_WITH_MIGRATION_ID = 'legacy-shared-with-to-entries'

/** Rewrites legacy bare-sub sharedWith entries as { sub, role: 'edit' } — the role normalizeShared gives them. */
export function migrateLegacySharedWith(): Promise<number> {
  const toEntry = {
    $cond: [{ $eq: [{ $type: '$$this' }, 'string'] }, { sub: '$$this', role: EDIT_ROLE }, '$$this'],
  }
  return runOnce(LEGACY_SHARED_WITH_MIGRATION_ID, async () => {
    const { modifiedCount } = await Trip.collection.updateMany(
      { sharedWith: { $type: 'string' } },
      [{ $set: { sharedWith: { $map: { input: '$sharedWith', in: toEntry } } } }],
    )
    return modifiedCount
  })
}
