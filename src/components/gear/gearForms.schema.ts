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

/** A number typed into a text box, or blank. */
export const numberText = z.string().trim().refine(
  (v) => v === '' || (Number.isFinite(Number(v)) && Number(v) >= 0),
  'Enter a number, or leave it blank',
)

/** The owner's own fields — every form that saves a closet item has them. */
export const mineSchema = z.object({
  /** The size owned: its id for a catalog product, its label for one being added. '' when there are no sizes. */
  variant: z.string(),
  color: z.string().trim().max(MAX_COLOR_LENGTH),
  /** The owner's weight in their unit; blank means the catalog's. */
  weight: numberText,
  defaultUse: z.enum(GEAR_USES),
  notes: z.string().max(MAX_NOTE_LENGTH),
  /** yyyy-mm-dd, or ''. */
  purchaseDate: z.string(),
})

export type MineValues = z.infer<typeof mineSchema>

export const homemadeSchema = mineSchema.extend({
  name: z.string().trim().min(1, 'Name it').max(MAX_NAME_LENGTH),
  category: z.enum(GEAR_CATEGORIES),
})

export type HomemadeValues = z.infer<typeof homemadeSchema>

const sizeSchema = z.object({
  label: z.string().trim().min(1, 'Name the size').max(MAX_SIZE_LABEL_LENGTH),
  weight: numberText,
})

/** A new catalog product plus the owner's copy of it. */
export const newProductSchema = mineSchema.extend({
  brand: z.string().trim().min(1, 'Who makes it?').max(MAX_BRAND_LENGTH),
  productName: z.string().trim().min(1, 'Name it').max(MAX_NAME_LENGTH),
  category: z.enum(GEAR_CATEGORIES),
  link: z.string().trim().refine((v) => v === '' || isSafeExternalUrl(v), 'Enter a full http(s) link'),
  /** The product's weight when it comes in one size. */
  catalogWeight: numberText,
  volumeL: numberText,
  sidedness: z.enum(['', 'hard', 'soft']),
  sizes: z.array(sizeSchema).max(MAX_SIZES),
}).refine(
  (v) => new Set(v.sizes.map((s) => s.label.trim().toLowerCase())).size === v.sizes.length,
  { message: 'Each size needs its own name', path: ['sizes'] },
).refine(
  (v) => v.sizes.length === 0 || v.sizes.some((s) => s.label.trim() === v.variant),
  { message: 'Pick your size', path: ['variant'] },
)

export type NewProductValues = z.infer<typeof newProductSchema>

export const EMPTY_MINE: MineValues = { variant: '', color: '', weight: '', defaultUse: 'carried', notes: '', purchaseDate: '' }
