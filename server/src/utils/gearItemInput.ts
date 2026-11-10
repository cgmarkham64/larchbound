import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'
import { validObjectId } from './objectId'
import { boundedNumber, parseCategory, requiredText } from './gearProductInput'
import {
  isGearUse, GEAR_USES, type GearCategory, type GearUse,
  MAX_PRODUCT_NAME_LENGTH, MAX_BRAND_LENGTH, MAX_WEIGHT_GRAMS, MAX_NOTE_LENGTH, MAX_COLOR_LENGTH,
} from './gearConstants'

export interface GearOverrides {
  name?: string
  brand?: string
  category?: GearCategory
  weightGrams?: number
}

/** The owner's own fields. An empty string or null clears an optional one. */
export interface GearItemChanges {
  variantId?: string
  overrides?: GearOverrides
  color?: string | null
  notes?: string | null
  purchaseDate?: Date | null
  defaultUse?: GearUse
  retired?: boolean
}

export interface GearItemCreate extends GearItemChanges {
  productId?: string
}

function parseId(value: unknown, field: string): string {
  if (typeof value !== 'string' || !validObjectId(value)) throw new HttpError(400, `${field} is invalid`)
  return value
}

/** Optional text: null or blank clears it. */
function clearableText(value: unknown, field: string, maxLength: number): string | null {
  if (value === null || (typeof value === 'string' && value.trim() === '')) return null
  return requiredText(value, field, maxLength)
}

function parseDate(value: unknown): Date | null {
  if (value === null || value === '') return null
  const date = typeof value === 'string' ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) throw new HttpError(400, 'purchaseDate must be a date')
  return date
}

function parseUse(value: unknown): GearUse {
  if (!isGearUse(value)) throw new HttpError(400, `defaultUse must be one of: ${GEAR_USES.join(', ')}`)
  return value
}

/** Replaces the whole overrides object, so leaving a key out clears that override. */
function parseOverrides(value: unknown): GearOverrides {
  if (!isPlainObject(value)) throw new HttpError(400, 'overrides must be an object')
  const overrides: GearOverrides = {}
  if (value.name != null) overrides.name = requiredText(value.name, 'Override name', MAX_PRODUCT_NAME_LENGTH)
  if (value.brand != null) overrides.brand = requiredText(value.brand, 'Override brand', MAX_BRAND_LENGTH)
  if (value.category != null) overrides.category = parseCategory(value.category)
  if (value.weightGrams != null) overrides.weightGrams = boundedNumber(value.weightGrams, 'Override weight', MAX_WEIGHT_GRAMS)
  return overrides
}

/** Validated owner fields from a closet item body; unknown keys are ignored. */
export function parseGearItemChanges(body: unknown): GearItemChanges {
  if (!isPlainObject(body)) throw new HttpError(400, 'Gear item must be an object')
  const changes: GearItemChanges = {}
  if (body.variantId !== undefined) changes.variantId = parseId(body.variantId, 'variantId')
  if (body.overrides !== undefined) changes.overrides = parseOverrides(body.overrides)
  if (body.color !== undefined) changes.color = clearableText(body.color, 'color', MAX_COLOR_LENGTH)
  if (body.notes !== undefined) changes.notes = clearableText(body.notes, 'notes', MAX_NOTE_LENGTH)
  if (body.purchaseDate !== undefined) changes.purchaseDate = parseDate(body.purchaseDate)
  if (body.defaultUse !== undefined) changes.defaultUse = parseUse(body.defaultUse)
  if (body.retired !== undefined) changes.retired = body.retired === true
  return changes
}

/** A new closet item: a catalog product, or a homemade one with its own name and category. */
export function parseGearItemCreate(body: unknown): GearItemCreate {
  const changes = parseGearItemChanges(body)
  const productId = isPlainObject(body) && body.productId != null ? parseId(body.productId, 'productId') : undefined
  if (!productId && (!changes.overrides?.name || !changes.overrides.category)) {
    throw new HttpError(400, 'A homemade item needs a name and category')
  }
  return productId ? { ...changes, productId } : changes
}
