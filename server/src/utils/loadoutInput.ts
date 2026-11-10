import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'
import { validObjectId } from './objectId'
import { requiredText } from './gearProductInput'
import {
  GEAR_USES, isGearUse, type GearUse,
  MAX_LOADOUT_NAME_LENGTH, MAX_LOADOUT_DESCRIPTION_LENGTH, MAX_LOADOUT_QTY, MAX_LOADOUT_ITEMS,
} from './gearConstants'

export interface LoadoutEntryInput {
  gearItemId: string
  qty: number
  use: GearUse
}

export interface LoadoutChanges {
  name?: string
  /** null or blank clears it. */
  description?: string | null
  items?: LoadoutEntryInput[]
  isDefault?: boolean
}

export interface LoadoutCreate extends LoadoutChanges {
  name: string
}

/** A whole number from 1 to MAX_LOADOUT_QTY; `label` names the item in the error. */
export function parseQty(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > MAX_LOADOUT_QTY) {
    throw new HttpError(400, `${label} qty must be a whole number from 1 to ${MAX_LOADOUT_QTY}`)
  }
  return value
}

export function parseLoadoutEntry(value: unknown, index: number): LoadoutEntryInput {
  if (!isPlainObject(value)) throw new HttpError(400, `Item ${index} is malformed`)
  const { gearItemId, qty = 1, use } = value
  if (typeof gearItemId !== 'string' || !validObjectId(gearItemId)) throw new HttpError(400, `Item ${index} has an invalid gearItemId`)
  if (!isGearUse(use)) throw new HttpError(400, `Item ${index} use must be one of: ${GEAR_USES.join(', ')}`)
  return { gearItemId, qty: parseQty(qty, `Item ${index}`), use }
}

/** Each closet item at most once — quantity covers "two of these". */
export function parseEntryList<T extends LoadoutEntryInput>(value: unknown, parse: (value: unknown, index: number) => T): T[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'items must be an array')
  if (value.length > MAX_LOADOUT_ITEMS) throw new HttpError(400, `At most ${MAX_LOADOUT_ITEMS} items`)
  const entries = value.map(parse)
  if (new Set(entries.map((e) => e.gearItemId)).size !== entries.length) throw new HttpError(400, 'Each item can appear once')
  return entries
}

const parseEntries = (value: unknown) => parseEntryList(value, parseLoadoutEntry)

function parseDescription(value: unknown): string | null {
  if (value === null || (typeof value === 'string' && value.trim() === '')) return null
  return requiredText(value, 'description', MAX_LOADOUT_DESCRIPTION_LENGTH)
}

/** Validated loadout fields present in `body`; unknown keys are ignored. */
export function parseLoadoutChanges(body: unknown): LoadoutChanges {
  if (!isPlainObject(body)) throw new HttpError(400, 'Loadout must be an object')
  const changes: LoadoutChanges = {}
  if (body.name !== undefined) changes.name = requiredText(body.name, 'name', MAX_LOADOUT_NAME_LENGTH)
  if (body.description !== undefined) changes.description = parseDescription(body.description)
  if (body.items !== undefined) changes.items = parseEntries(body.items)
  if (body.isDefault !== undefined) {
    if (typeof body.isDefault !== 'boolean') throw new HttpError(400, 'isDefault must be true or false')
    changes.isDefault = body.isDefault
  }
  return changes
}

export function parseLoadoutCreate(body: unknown): LoadoutCreate {
  const { name, ...rest } = parseLoadoutChanges(body)
  if (name === undefined) throw new HttpError(400, 'name is required')
  return { name, ...rest }
}
