import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'
import { validObjectId } from './objectId'
import {
  GEAR_CATEGORIES, isGearCategory, isSidedness, isProductStatus,
  type GearCategory, type Sidedness, type ProductStatus,
  MAX_PRODUCT_NAME_LENGTH, MAX_BRAND_LENGTH, MAX_LINK_LENGTH, MAX_VARIANTS, MAX_VARIANT_LABEL_LENGTH,
  MAX_WEIGHT_GRAMS, MAX_VOLUME_LITERS, MAX_NOTE_LENGTH,
} from './gearConstants'

export interface VariantInput {
  /** An existing variant's id — kept so owned items that point at it stay linked. */
  id?: string
  label: string
  weightGrams?: number
}

export interface ProductFields {
  name: string
  brand: string
  category: GearCategory
  link?: string
  weightGrams?: number
  variants: VariantInput[]
  sidedness?: Sidedness
  volumeL?: number
}

export type ProductChanges = Partial<ProductFields>

/** The fields a product body may carry — anything else is ignored. */
export const PRODUCT_FIELD_KEYS = [
  'name', 'brand', 'category', 'link', 'weightGrams', 'variants', 'sidedness', 'volumeL',
] as const

export function requiredText(value: unknown, field: string, maxLength: number): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new HttpError(400, `${field} is required`)
  if (text.length > maxLength) throw new HttpError(400, `${field} must be at most ${maxLength} characters`)
  return text
}

export function boundedNumber(value: unknown, field: string, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
    throw new HttpError(400, `${field} must be a number from 0 to ${max}`)
  }
  return value
}

export function parseCategory(value: unknown): GearCategory {
  if (!isGearCategory(value)) throw new HttpError(400, `category must be one of: ${GEAR_CATEGORIES.join(', ')}`)
  return value
}

function parseLink(value: unknown): string {
  const link = requiredText(value, 'link', MAX_LINK_LENGTH)
  let protocol: string
  try {
    protocol = new URL(link).protocol
  } catch {
    throw new HttpError(400, 'link must be a URL')
  }
  if (protocol !== 'https:' && protocol !== 'http:') throw new HttpError(400, 'link must be an http(s) URL')
  return link
}

function parseVariant(value: unknown, index: number): VariantInput {
  if (!isPlainObject(value)) throw new HttpError(400, `Variant ${index} is malformed`)
  const variant: VariantInput = { label: requiredText(value.label, `Variant ${index} label`, MAX_VARIANT_LABEL_LENGTH) }
  if (value.id !== undefined) {
    if (typeof value.id !== 'string' || !validObjectId(value.id)) throw new HttpError(400, `Variant ${index} has an invalid id`)
    variant.id = value.id
  }
  if (value.weightGrams !== undefined) variant.weightGrams = boundedNumber(value.weightGrams, `Variant ${index} weight`, MAX_WEIGHT_GRAMS)
  return variant
}

function parseVariants(value: unknown): VariantInput[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'variants must be an array')
  if (value.length > MAX_VARIANTS) throw new HttpError(400, `At most ${MAX_VARIANTS} variants`)
  const variants = value.map(parseVariant)
  const labels = new Set(variants.map((v) => v.label.toLowerCase()))
  if (labels.size !== variants.length) throw new HttpError(400, 'Variant labels must be unique')
  const ids = variants.flatMap((v) => (v.id ? [v.id] : []))
  if (new Set(ids).size !== ids.length) throw new HttpError(400, 'Variant ids must be unique')
  return variants
}

export function parseSidedness(value: unknown): Sidedness {
  if (!isSidedness(value)) throw new HttpError(400, 'sidedness must be hard or soft')
  return value
}

/** Each product field present in `body`, validated; 400s on the first bad one. */
function pickProductFields(body: Record<string, unknown>): ProductChanges {
  const fields: ProductChanges = {}
  if (body.name !== undefined) fields.name = requiredText(body.name, 'name', MAX_PRODUCT_NAME_LENGTH)
  if (body.brand !== undefined) fields.brand = requiredText(body.brand, 'brand', MAX_BRAND_LENGTH)
  if (body.category !== undefined) fields.category = parseCategory(body.category)
  if (body.link !== undefined) fields.link = parseLink(body.link)
  if (body.weightGrams !== undefined) fields.weightGrams = boundedNumber(body.weightGrams, 'weightGrams', MAX_WEIGHT_GRAMS)
  if (body.variants !== undefined) fields.variants = parseVariants(body.variants)
  if (body.sidedness !== undefined) fields.sidedness = parseSidedness(body.sidedness)
  if (body.volumeL !== undefined) fields.volumeL = boundedNumber(body.volumeL, 'volumeL', MAX_VOLUME_LITERS)
  return fields
}

/** A new catalog product: name, brand and category required. */
export function parseProductFields(body: unknown): ProductFields {
  if (!isPlainObject(body)) throw new HttpError(400, 'Product must be an object')
  const { name, brand, category, variants = [], ...rest } = pickProductFields(body)
  if (name === undefined || brand === undefined || category === undefined) {
    throw new HttpError(400, 'name, brand and category are required')
  }
  return { name, brand, category, variants, ...rest }
}

/** A partial edit to a product (a suggestion or an admin edit) — at least one field. */
export function parseProductChanges(body: unknown): ProductChanges {
  if (!isPlainObject(body)) throw new HttpError(400, 'changes must be an object')
  const changes = pickProductFields(body)
  if (Object.keys(changes).length === 0) throw new HttpError(400, 'No changes given')
  return changes
}

export interface AdminProductEdit {
  changes: ProductChanges
  status?: ProductStatus
}

/** An admin's edit: field changes, a status (e.g. verifying it), or both. */
export function parseAdminProductEdit(body: unknown): AdminProductEdit {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body must be an object')
  const changes = body.changes === undefined ? {} : parseProductChanges(body.changes)
  if (body.status !== undefined && !isProductStatus(body.status)) throw new HttpError(400, 'status must be unverified or verified')
  const status = isProductStatus(body.status) ? body.status : undefined
  if (!status && Object.keys(changes).length === 0) throw new HttpError(400, 'No changes given')
  return status ? { changes, status } : { changes }
}

/** An optional free-text note (a suggestion's reason, a review comment). */
export function optionalNote(value: unknown): string | undefined {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) return undefined
  return requiredText(value, 'note', MAX_NOTE_LENGTH)
}

/** Like parseProductChanges, but drops bad fields instead of rejecting — for AI output. */
export function salvageProductChanges(body: Record<string, unknown>): ProductChanges {
  return PRODUCT_FIELD_KEYS.reduce<ProductChanges>((salvaged, key) => {
    try {
      return { ...salvaged, ...pickProductFields({ [key]: body[key] }) }
    } catch {
      return salvaged
    }
  }, {})
}
