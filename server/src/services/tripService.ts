import { Types } from 'mongoose'
import { Trip } from '../models/Trip'
import { UserProfile } from '../models/UserProfile'
import { HttpError } from '../utils/routeHelpers'
import { isPlainObject } from '../utils/isPlainObject'
import { sharedFoodPatch } from './planFoodService'
import { parseWaypoints } from '../utils/waypoints'
import { parseSharedGear } from '../utils/planGearInput'
import { parseSharedDepart } from '../utils/departInput'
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
  _id: Types.ObjectId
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

export async function fetchTripForRead(tripId: string, sub: string): Promise<TripLean> {
  const trip = (await Trip.findById(tripId).lean()) as TripLean | null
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
    .lean<TripLean[]>()
  return withPendingInvites(await Promise.all(trips.map(populateTripUsers)), sub)
}

export async function getTripForUser(tripId: string, sub: string) {
  const trip = await fetchTripForRead(tripId, sub)
  const [withInvites] = await withPendingInvites([await populateTripUsers(trip)], sub)
  return withInvites
}

interface StageContext {
  /** Whether someone is on the trip. */
  isMember: (sub: string) => boolean
  /** The person saving. */
  sub: string
  /** The trip's stored planStages, before this save. */
  stored: unknown
}

const storedStage = (stored: unknown, key: string) => isPlainObject(stored) ? stored[key] : undefined

/** Stages whose shared slice is cleaned or validated before it's stored. */
function sharedStageValue(key: string, value: unknown, ctx: StageContext): unknown {
  if (key === 'food') return sharedFoodPatch(value)
  if (key === 'gear') return parseSharedGear(value, ctx.isMember)
  if (key === 'depart') return parseSharedDepart(value, storedStage(ctx.stored, key), ctx.sub)
  return value
}

/** The stages in `planStages`, each checked and cleaned; unknown stage keys are a 400. */
function sharedStages(planStages: unknown, ctx: StageContext): Record<string, unknown> {
  if (!isPlainObject(planStages)) throw new HttpError(400, 'planStages must be an object')
  return Object.fromEntries(Object.entries(planStages).map(([key, value]) => {
    if (!(STAGE_IDS as readonly string[]).includes(key)) throw new HttpError(400, `Unknown plan stage: ${key}`)
    return [key, sharedStageValue(key, value, ctx)]
  }))
}

// Each stage is written to its own path so editors working on different stages
// don't overwrite each other — the client only sends the stages that changed.
function stagePatchUpdate(planStages: unknown, trip: TripDoc, sub: string): Record<string, unknown> {
  if (planStages === undefined) return {}
  const stored: unknown = trip.toObject().planStages
  const stages = sharedStages(planStages, { isMember: (s) => canRead(trip, s), sub, stored })
  return Object.fromEntries(Object.entries(stages).map(([key, value]) => [`planStages.${key}`, value]))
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
  // A new trip's only member is its owner.
  const stages = body.planStages !== undefined
    ? { planStages: sharedStages(body.planStages, { isMember: (s) => s === sub, sub, stored: undefined }) }
    : {}
  return Trip.create({ ...body, ...waypoints, ...stages, ownerSub: sub, sharedWith: [] })
}

type TripDoc = InstanceType<typeof Trip>
type UpdateOperators = Record<string, Record<string, unknown>>

// Body keys never cast through trip.set(): written raw, server-owned, or
// immutable (a client echoing the whole trip back would `$set` its _id).
const UNCAST_FIELDS = [...DIRECT_WRITE_FIELDS, 'planStages', 'ownerSub', '_id', 'id', '__v', 'createdAt', 'updatedAt']

/**
 * Casts and validates the schema-typed fields through Mongoose, and returns the
 * update save() would have sent ($set / $unset / version $inc) without sending it.
 */
async function castFieldUpdate(trip: TripDoc, sub: string, body: Record<string, unknown>): Promise<UpdateOperators> {
  const rest = { ...body }
  for (const f of UNCAST_FIELDS) delete rest[f]
  if (trip.ownerSub !== sub) delete rest.sharedWith
  trip.set(rest)
  if ('gpxPlanned' in rest) trip.markModified('gpxPlanned')
  await trip.validate()
  return minimizeUpdate(trip.$getChanges())
}

/** What save() does with the change set: empty objects are `$unset`, not stored as `{}`. */
function minimizeUpdate(update: UpdateOperators): UpdateOperators {
  const $set = { ...update.$set }
  const $unset = { ...update.$unset }
  for (const [key, value] of Object.entries($set)) {
    if (isPojo(value) && minimize(value) === undefined) {
      delete $set[key]
      $unset[key] = 1
    }
  }
  return { ...update, $set, $unset }
}

// Literal objects only — a Date or ObjectId has no own keys but isn't empty.
function isPojo(value: unknown): value is Record<string, unknown> {
  if (!isPlainObject(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

/** Drops undefined values and empty objects, recursively; undefined if nothing is left. */
function minimize(obj: Record<string, unknown>): Record<string, unknown> | undefined {
  for (const [key, value] of Object.entries(obj)) {
    const kept = isPojo(value) ? minimize(value) : value
    if (kept === undefined) delete obj[key]
    else obj[key] = kept
  }
  return Object.keys(obj).length ? obj : undefined
}

// A trip stored without planStages gets the schema's `{}` default in its change
// set, and touching both `planStages` and `planStages.weather` is a Mongo conflict.
function withoutCoveredPaths(fields: Record<string, unknown> = {}, directUpdate: Record<string, unknown>) {
  const directPaths = Object.keys(directUpdate)
  const covered = (key: string) => directPaths.some((p) => p === key || p.startsWith(`${key}.`))
  return Object.fromEntries(Object.entries(fields).filter(([key]) => !covered(key)))
}

function mergeUpdates(fieldUpdate: UpdateOperators, directUpdate: Record<string, unknown>): UpdateOperators | null {
  const merged: UpdateOperators = {
    ...fieldUpdate,
    $set: { ...withoutCoveredPaths(fieldUpdate.$set, directUpdate), ...directUpdate },
    $unset: withoutCoveredPaths(fieldUpdate.$unset, directUpdate),
  }
  const operators = Object.fromEntries(Object.entries(merged).filter(([, fields]) => Object.keys(fields).length > 0))
  if (Object.keys(operators).length === 0) return null
  // The driver write skips Mongoose's timestamps plugin, so stamp updatedAt here.
  return { ...operators, $set: { ...operators.$set, updatedAt: new Date() } }
}

/**
 * Only applies an owner's sharedWith rewrite if the party is still what was
 * loaded — invite accepts and removals don't bump __v, so a version check alone
 * would let the stale array overwrite them.
 */
function writeFilter(trip: TripDoc, loadedSharedWith: unknown[], update: UpdateOperators) {
  if (!('sharedWith' in (update.$set ?? {}))) return { _id: trip._id }
  if (loadedSharedWith.length) return { _id: trip._id, sharedWith: loadedSharedWith }
  return { _id: trip._id, $or: [{ sharedWith: { $exists: false } }, { sharedWith: { $size: 0 } }] }
}

/**
 * Writes the update and returns the stored trip from the same call. A raw
 * findOneAndUpdate, not a Mongoose query, which would cast the raw fields.
 */
async function applyUpdate(trip: TripDoc, loadedSharedWith: unknown[], update: UpdateOperators | null) {
  if (!update) {
    const unchanged = await Trip.collection.findOne({ _id: trip._id })
    if (!unchanged) throw new HttpError(404, 'Not found')
    return unchanged
  }
  const filter = writeFilter(trip, loadedSharedWith, update)
  const updated = await Trip.collection.findOneAndUpdate(filter, update, { returnDocument: 'after' })
  if (!updated) throw await missedWriteError(trip)
  return updated
}

// The write matches nothing either because the trip was deleted after it was
// loaded, or because writeFilter's sharedWith check failed.
async function missedWriteError(trip: TripDoc): Promise<HttpError> {
  if (!(await Trip.exists({ _id: trip._id }))) return new HttpError(404, 'Not found')
  return new HttpError(409, 'The trip’s sharing changed — reload and try again')
}

/** A raw driver document as a TripLean — a trip stored before sharedWith existed has none. */
function toTripLean(doc: Record<string, unknown>): TripLean {
  const { _id, ownerSub, sharedWith = [] } = doc
  if (!(_id instanceof Types.ObjectId) || typeof ownerSub !== 'string' || !Array.isArray(sharedWith)) throw new HttpError(500, 'Malformed trip')
  return { ...doc, _id, ownerSub, sharedWith }
}

/** Builds the whole update first, then writes it in one call, so a failed write never leaves half of it stored. */
export async function updateTrip(tripId: string, sub: string, body: Record<string, unknown>) {
  const trip = await Trip.findById(tripId)
  if (!trip) throw new HttpError(404, 'Not found')
  if (!canWrite(trip, sub)) throw new HttpError(403, 'Forbidden')

  rejectPathKeys(body)
  const loadedSharedWith: unknown[] = trip.toObject().sharedWith ?? []
  const directUpdate = { ...directFieldUpdate(body), ...stagePatchUpdate(body.planStages, trip, sub) }
  const update = mergeUpdates(await castFieldUpdate(trip, sub, body), directUpdate)
  const stored = await applyUpdate(trip, loadedSharedWith, update)
  return populateTripUsers(toTripLean(stored))
}
const GROUP_ITEMS = '$planStages.gear.groupItems'

/**
 * planStages with nothing in the group gear left assigned to `sub`. Rewritten
 * whole, and only when there's a group list: setting the nested path directly
 * would create an empty `planStages.gear` on every trip without one.
 */
function unassignCarrier(sub: string) {
  const unassigned = {
    $cond: [{ $eq: ['$$this.carriedBySub', { $literal: sub }] }, { $mergeObjects: ['$$this', { carriedBySub: null }] }, '$$this'],
  }
  const gear = { $mergeObjects: ['$planStages.gear', { groupItems: { $map: { input: GROUP_ITEMS, in: unassigned } } }] }
  return { $cond: [{ $isArray: GROUP_ITEMS }, { $mergeObjects: ['$planStages', { gear }] }, '$planStages'] }
}

/**
 * Drops a member from sharedWith in either shape (legacy bare sub or
 * { sub, role }) — a `$pull: { sharedWith: { sub } }` misses the bare form and
 * would leave a removed member with access — and unassigns the group gear they
 * were carrying, in the same write. `$literal` keeps a sub that starts with `$`
 * from being read as a field path.
 */
export async function removeMember(tripId: Types.ObjectId, sub: string): Promise<void> {
  const notMember = { $and: [{ $ne: ['$$this', { $literal: sub }] }, { $ne: ['$$this.sub', { $literal: sub }] }] }
  await Trip.collection.updateOne(
    { _id: tripId },
    [{ $set: { sharedWith: { $filter: { input: '$sharedWith', cond: notMember } }, planStages: unassignCarrier(sub) } }],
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
