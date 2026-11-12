import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'
import { validObjectId } from './objectId'
import { boundedNumber, parseCategory, parseSidedness, requiredText } from './gearProductInput'
import { parseEntryList, parseLoadoutEntry, parseQty, type LoadoutEntryInput } from './loadoutInput'
import {
  MAX_GROUP_ITEMS, MAX_GROUP_ITEM_ID_LENGTH, MAX_PRODUCT_NAME_LENGTH, MAX_WATER_LITERS, MAX_WEIGHT_GRAMS, WATER_STEP_LITERS,
  type GearCategory, type Sidedness,
} from './gearConstants'

/** One row of the caller's pack as the client sends it — the server fills in name and weight. */
export interface PackEntryInput extends LoadoutEntryInput {
  leftHome: boolean
}

export interface GroupItem {
  id: string
  name: string
  category: GearCategory
  sidedness?: Sidedness
  weightGrams: number | null
  qty: number
  /** Null while nobody has said they'll carry it. */
  carriedBySub: string | null
  /** The closet item it came from, if any — only ever informational. */
  gearItemId?: string
}

function parsePackEntry(value: unknown, index: number): PackEntryInput {
  const entry = parseLoadoutEntry(value, index)
  const leftHome = isPlainObject(value) ? value.leftHome ?? false : false
  if (typeof leftHome !== 'boolean') throw new HttpError(400, `Item ${index} leftHome must be true or false`)
  return { ...entry, leftHome }
}

/** The `items` of a PUT /api/trips/:id/gear body. */
export function parsePackEntries(body: unknown): PackEntryInput[] {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body must be an object')
  return parseEntryList(body.items, parsePackEntry)
}

export function parseLoadoutPick(body: unknown): string {
  const loadoutId = isPlainObject(body) ? body.loadoutId : undefined
  if (typeof loadoutId !== 'string' || !validObjectId(loadoutId)) throw new HttpError(400, 'loadoutId is required')
  return loadoutId
}

/** The `liters` of a PUT /api/trips/:id/gear/water body: 0 to MAX_WATER_LITERS, in WATER_STEP_LITERS steps. */
export function parseWaterLiters(body: unknown): number {
  const liters = isPlainObject(body) ? body.liters : undefined
  if (typeof liters !== 'number' || liters < 0 || liters > MAX_WATER_LITERS || !Number.isInteger(liters / WATER_STEP_LITERS)) {
    throw new HttpError(400, `liters must be 0–${MAX_WATER_LITERS} in steps of ${WATER_STEP_LITERS}`)
  }
  return liters
}

function parseGroupItemId(value: unknown, index: number): string {
  if (typeof value !== 'string' || !value || value.length > MAX_GROUP_ITEM_ID_LENGTH) {
    throw new HttpError(400, `Group item ${index} has an invalid id`)
  }
  return value
}

function parseOptionalWeight(value: unknown, index: number): number | null {
  return value === undefined || value === null ? null : boundedNumber(value, `Group item ${index} weight`, MAX_WEIGHT_GRAMS)
}

function optionalGroupFields(value: Record<string, unknown>, index: number): Pick<GroupItem, 'sidedness' | 'gearItemId'> {
  const { sidedness, gearItemId } = value
  if (gearItemId !== undefined && (typeof gearItemId !== 'string' || !validObjectId(gearItemId))) {
    throw new HttpError(400, `Group item ${index} has an invalid gearItemId`)
  }
  return {
    ...(sidedness !== undefined ? { sidedness: parseSidedness(sidedness) } : {}),
    ...(gearItemId !== undefined ? { gearItemId } : {}),
  }
}

/**
 * A carrier who's no longer on the trip (they left, or were removed) reads as
 * unassigned rather than a 400 — otherwise the next save of a list the client
 * already holds would fail for everyone.
 */
function parseGroupItem(value: unknown, index: number, isMember: (sub: string) => boolean): GroupItem {
  if (!isPlainObject(value)) throw new HttpError(400, `Group item ${index} is malformed`)
  const { carriedBySub, qty = 1 } = value
  if (carriedBySub !== undefined && carriedBySub !== null && typeof carriedBySub !== 'string') {
    throw new HttpError(400, `Group item ${index} carriedBySub must be a string or null`)
  }
  return {
    id: parseGroupItemId(value.id, index),
    name: requiredText(value.name, `Group item ${index} name`, MAX_PRODUCT_NAME_LENGTH),
    category: parseCategory(value.category),
    weightGrams: parseOptionalWeight(value.weightGrams, index),
    qty: parseQty(qty, `Group item ${index}`),
    carriedBySub: typeof carriedBySub === 'string' && isMember(carriedBySub) ? carriedBySub : null,
    ...optionalGroupFields(value, index),
  }
}

function parseGroupItems(value: unknown, isMember: (sub: string) => boolean): GroupItem[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new HttpError(400, 'groupItems must be an array')
  if (value.length > MAX_GROUP_ITEMS) throw new HttpError(400, `At most ${MAX_GROUP_ITEMS} group items`)
  const items = value.map((item, index) => parseGroupItem(item, index, isMember))
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new HttpError(400, 'Group item ids must be unique')
  return items
}

export interface SharedGear {
  groupItems: GroupItem[]
  /** The party's "gear adjusted for conditions" tick, on a risky departure. */
  gearAdjusted?: boolean
}

/**
 * The shared `planStages.gear` slice: the party's group gear and conditions
 * tick. Anything else in the patch (the pre-rebuild stage's fields) is dropped.
 */
export function parseSharedGear(value: unknown, isMember: (sub: string) => boolean): SharedGear {
  if (!isPlainObject(value)) throw new HttpError(400, 'planStages.gear must be an object')
  const { gearAdjusted } = value
  if (gearAdjusted !== undefined && typeof gearAdjusted !== 'boolean') throw new HttpError(400, 'gearAdjusted must be true or false')
  return {
    groupItems: parseGroupItems(value.groupItems, isMember),
    ...(gearAdjusted !== undefined ? { gearAdjusted } : {}),
  }
}
