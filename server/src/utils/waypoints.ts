import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'

// Mirrors WAYPOINT_TYPES in src/types/index.ts — the client renders an icon per
// type and crashes on one it doesn't know, so nothing else may be stored.
export const WAYPOINT_TYPES = [
  'campsite', 'wildlife', 'viewpoint', 'no-water', 'some-water', 'lots-of-water', 'resupply', 'other',
] as const

export type WaypointType = (typeof WAYPOINT_TYPES)[number]

export interface Waypoint {
  id: string
  type: WaypointType
  label: string
  lat: number
  lon: number
  notes?: string
  photoId?: string
}

const MAX_LAT = 90
const MAX_LON = 180

function isWaypointType(value: unknown): value is WaypointType {
  return (WAYPOINT_TYPES as readonly unknown[]).includes(value)
}

function inRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= max
}

function optionalString(value: unknown): value is string | undefined {
  return value === undefined || typeof value === 'string'
}

function isWaypoint(value: unknown): value is Waypoint {
  if (!isPlainObject(value)) return false
  const { id, type, label, lat, lon, notes, photoId } = value
  return typeof id === 'string' && isWaypointType(type) && typeof label === 'string'
    && inRange(lat, MAX_LAT) && inRange(lon, MAX_LON) && optionalString(notes) && optionalString(photoId)
}

/** Validates a client-supplied waypoints array; 400s on the first bad entry. */
export function parseWaypoints(value: unknown): Waypoint[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'waypoints must be an array')
  const badIndex = value.findIndex((wp) => !isWaypoint(wp))
  if (badIndex >= 0) {
    const type = isPlainObject(value[badIndex]) ? value[badIndex].type : undefined
    const reason = isWaypointType(type) ? 'is malformed' : `has unknown type (expected one of: ${WAYPOINT_TYPES.join(', ')})`
    throw new HttpError(400, `Waypoint ${badIndex} ${reason}`)
  }
  return value.filter(isWaypoint)
}
