import { z } from 'zod'
import { GEAR_CATEGORIES, GEAR_USES } from '../../types'
import { isSafeExternalUrl } from '../../lib/utils'

// Mirrors the server's limits in server/src/utils/gearConstants.ts.
export const MAX_NAME_LENGTH = 120
const MAX_BRAND_LENGTH = 80
const MAX_COLOR_LENGTH = 40
const MAX_NOTE_LENGTH = 2000
const MAX_SIZES = 12
const MAX_SIZE_LABEL_LENGTH = 40
const MAX_LINK_LENGTH = 500
const MAX_VOLUME_LITERS = 150

/** Trimmed text of at most `max` characters, saying how long it is when it's over. */
const boundedText = (max: number) => z.string().trim().max(max, {
  error: (issue) => `Too long — ${max} characters at most${typeof issue.input === 'string' ? ` (this is ${issue.input.length})` : ''}`,
})

/** A number typed into a text box, or blank. */
export const numberText = z.string().trim().refine(
  (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0),
  'Enter a number, or leave it blank',
)

/** The owner's own fields — every form that saves a closet item has them. */
export const mineSchema = z.object({
  /** The size owned: its id for a catalog product, its label for one being added. '' when there are no sizes. */
  variant: z.string(),
  color: boundedText(MAX_COLOR_LENGTH),
  /** The owner's weight in their unit; blank means the catalog's. */
  weight: numberText,
  defaultUse: z.enum(GEAR_USES),
  notes: boundedText(MAX_NOTE_LENGTH),
  /** yyyy-mm-dd, or ''. */
  purchaseDate: z.string(),
})

export type MineValues = z.infer<typeof mineSchema>

export const homemadeSchema = mineSchema.extend({
  name: boundedText(MAX_NAME_LENGTH).min(1, 'Name it'),
  category: z.enum(GEAR_CATEGORIES),
})

export type HomemadeValues = z.infer<typeof homemadeSchema>

const sizeSchema = z.object({
  label: boundedText(MAX_SIZE_LABEL_LENGTH).min(1, 'Name the size'),
  weight: numberText,
  /** An existing size's id, when editing a catalog product — kept so closet items that own it stay linked. */
  variantId: z.string().optional(),
})

/** A catalog product's shared fields. */
const catalogShape = {
  brand: boundedText(MAX_BRAND_LENGTH).min(1, 'Who makes it?'),
  productName: boundedText(MAX_NAME_LENGTH).min(1, 'Name it'),
  category: z.enum(GEAR_CATEGORIES),
  link: boundedText(MAX_LINK_LENGTH).refine((v) => v === '' || isSafeExternalUrl(v), 'Enter a full http(s) link'),
  /** The product's weight when it comes in one size. */
  catalogWeight: numberText,
  volumeL: numberText.refine((v) => v === '' || Number(v) <= MAX_VOLUME_LITERS, `${MAX_VOLUME_LITERS} L at most`),
  sidedness: z.enum(['', 'hard', 'soft']),
  sizes: z.array(sizeSchema).max(MAX_SIZES),
}

const uniqueSizeNames = (v: { sizes: Array<{ label: string }> }) =>
  new Set(v.sizes.map((s) => s.label.trim().toLowerCase())).size === v.sizes.length
const UNIQUE_SIZES = { message: 'Each size needs its own name', path: ['sizes'] }

/** A new catalog product plus the owner's copy of it. */
export const newProductSchema = mineSchema.extend(catalogShape).refine(uniqueSizeNames, UNIQUE_SIZES).refine(
  (v) => v.sizes.length === 0 || v.sizes.some((s) => s.label.trim() === v.variant),
  { message: 'Pick your size', path: ['variant'] },
)

export type NewProductValues = z.infer<typeof newProductSchema>

/** An edit to an existing catalog product — an admin's, or someone's suggested correction with a note. */
export const productEditSchema = z.object({ ...catalogShape, note: boundedText(MAX_NOTE_LENGTH) }).refine(uniqueSizeNames, UNIQUE_SIZES)

export type ProductEditValues = z.infer<typeof productEditSchema>

/** The catalog fields every product form has — what CatalogEntryFields and SizeFields edit. */
export type CatalogValues = Pick<ProductEditValues, keyof typeof catalogShape>

export const EMPTY_MINE: MineValues = { variant: '', color: '', weight: '', defaultUse: 'carried', notes: '', purchaseDate: '' }
