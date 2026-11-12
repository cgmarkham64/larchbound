import { MACRO_KEYS, type MacroKey } from '../models/UserProfile'
import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'
import { validObjectId } from './objectId'

const MAX_TRIPS_PER_RESET = 100

export interface TripTargetsReset {
  tripIds: string[]
  fields: MacroKey[]
}

const isMacroKey = (value: unknown): value is MacroKey =>
  typeof value === 'string' && (MACRO_KEYS as readonly string[]).includes(value)

/** `{ tripIds, fields }` — which trips go back to the account defaults, for which targets. */
export function parseTripTargetsReset(body: unknown): TripTargetsReset {
  if (!isPlainObject(body)) throw new HttpError(400, 'body must be an object')
  const { tripIds, fields } = body
  if (!Array.isArray(tripIds) || tripIds.length === 0 || tripIds.length > MAX_TRIPS_PER_RESET) {
    throw new HttpError(400, `tripIds: 1–${MAX_TRIPS_PER_RESET} trip ids`)
  }
  if (!tripIds.every((id): id is string => typeof id === 'string' && validObjectId(id))) {
    throw new HttpError(400, 'tripIds: invalid id')
  }
  if (!Array.isArray(fields) || fields.length === 0 || !fields.every(isMacroKey)) {
    throw new HttpError(400, `fields: one or more of ${MACRO_KEYS.join(', ')}`)
  }
  return { tripIds, fields: [...new Set(fields)] }
}
