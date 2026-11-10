import { z } from 'zod'
import { isAxiosError } from 'axios'
import { api } from './api'
import { GEAR_CATEGORIES, GEAR_USES } from '../types'

// Weights are grams everywhere in the API; src/lib/units.ts converts for display.

const HTTP_CONFLICT = 409

/** Catalog search only runs from this many characters. */
export const MIN_CATALOG_QUERY_LENGTH = 2

const category = z.enum(GEAR_CATEGORIES).catch('other')
const optionalNumber = z.number().nullish().transform((v) => v ?? null)
const optionalString = z.string().nullish().transform((v) => v ?? null)

const variantSchema = z.object({
  _id: z.string(),
  label: z.string(),
  weightGrams: optionalNumber,
})

export const gearProductSchema = z.object({
  _id: z.string(),
  name: z.string(),
  brand: z.string(),
  category,
  link: optionalString,
  weightGrams: optionalNumber,
  variants: z.array(variantSchema).catch([]),
  sidedness: z.enum(['hard', 'soft']).nullish().catch(null).transform((v) => v ?? null),
  volumeL: optionalNumber,
  status: z.enum(['unverified', 'verified']).catch('unverified'),
})

/** One product in the shared catalog. */
export type GearProduct = z.infer<typeof gearProductSchema>
export type GearVariant = z.infer<typeof variantSchema>

const resolvedSchema = z.object({
  name: z.string(),
  brand: optionalString,
  category,
  weightGrams: optionalNumber,
  catalogWeightGrams: optionalNumber,
  modified: z.boolean().catch(false),
})

export const gearItemSchema = z.object({
  _id: z.string(),
  productId: optionalString,
  variantId: optionalString,
  overrides: z.object({
    name: z.string().optional(),
    brand: z.string().optional(),
    category: z.enum(GEAR_CATEGORIES).optional().catch(undefined),
    weightGrams: z.number().optional(),
  }).catch({}),
  color: optionalString,
  notes: optionalString,
  purchaseDate: optionalString,
  defaultUse: z.enum(GEAR_USES).catch('carried'),
  retired: z.boolean().catch(false),
  createdAt: z.string().catch(''),
  product: gearProductSchema.nullable().catch(null),
  resolved: resolvedSchema,
})

/** One thing in the caller's closet, with its catalog product and resolved name/weight. */
export type GearItem = z.infer<typeof gearItemSchema>

// AI output, already validated server-side field by field — every field may be missing.
const productPrefillSchema = z.object({
  name: z.string().optional(),
  brand: z.string().optional(),
  category: z.enum(GEAR_CATEGORIES).optional().catch(undefined),
  link: z.string().optional(),
  weightGrams: z.number().optional(),
  variants: z.array(z.object({ label: z.string(), weightGrams: z.number().optional() })).optional().catch(undefined),
  sidedness: z.enum(['hard', 'soft']).optional().catch(undefined),
  volumeL: z.number().optional(),
})

export type ProductPrefill = z.infer<typeof productPrefillSchema>

const lookupSchema = z.object({
  product: productPrefillSchema,
  confidence: z.enum(['high', 'medium', 'low']).catch('low'),
  duplicates: z.array(gearProductSchema).catch([]),
})

export type CatalogLookup = z.infer<typeof lookupSchema>

const duplicatesSchema = z.object({ duplicates: z.array(gearProductSchema) })

// ─── Catalog ──────────────────────────────────────────────────────────────────

export async function searchCatalog(q: string): Promise<GearProduct[]> {
  const { data } = await api.get<unknown>('/api/gear/catalog', { params: { q } })
  return z.array(gearProductSchema).parse(data)
}

export async function lookupCatalog(query: string): Promise<CatalogLookup> {
  const { data } = await api.post<unknown>('/api/gear/catalog/lookup', { query })
  return lookupSchema.parse(data)
}

export interface NewProduct {
  name: string
  brand: string
  category: (typeof GEAR_CATEGORIES)[number]
  link?: string
  weightGrams?: number
  variants: Array<{ label: string; weightGrams?: number }>
  sidedness?: 'hard' | 'soft'
  volumeL?: number
}

export type CreateProductResult =
  | { created: true; product: GearProduct }
  | { created: false; duplicates: GearProduct[] }

/** Adds a product to the catalog — or, on a 409, the existing products it may duplicate. */
export async function createCatalogProduct(
  product: NewProduct,
  options: { allowNearDuplicates: boolean; fromAi: boolean },
): Promise<CreateProductResult> {
  try {
    const { data } = await api.post<unknown>('/api/gear/catalog', {
      product, allowNearDuplicates: options.allowNearDuplicates, source: options.fromAi ? 'ai' : 'user',
    })
    return { created: true, product: gearProductSchema.parse(data) }
  } catch (err) {
    const conflict = isAxiosError(err) && err.response?.status === HTTP_CONFLICT
      ? duplicatesSchema.safeParse(err.response.data) : null
    if (conflict?.success) return { created: false, duplicates: conflict.data.duplicates }
    throw err
  }
}

// ─── Closet ───────────────────────────────────────────────────────────────────

/** The owner's own fields. null clears color / notes / purchaseDate; overrides are replaced whole. */
export interface GearItemInput {
  productId?: string
  variantId?: string
  overrides?: { name?: string; category?: (typeof GEAR_CATEGORIES)[number]; weightGrams?: number }
  color?: string | null
  notes?: string | null
  purchaseDate?: string | null
  defaultUse?: (typeof GEAR_USES)[number]
  retired?: boolean
}

export async function fetchGearItems(): Promise<GearItem[]> {
  const { data } = await api.get<unknown>('/api/gear-items')
  return z.array(gearItemSchema).parse(data)
}

export async function createGearItem(input: GearItemInput): Promise<GearItem> {
  const { data } = await api.post<unknown>('/api/gear-items', input)
  return gearItemSchema.parse(data)
}

export async function updateGearItem(id: string, input: GearItemInput): Promise<GearItem> {
  const { data } = await api.put<unknown>(`/api/gear-items/${id}`, input)
  return gearItemSchema.parse(data)
}

export async function deleteGearItem(id: string): Promise<void> {
  await api.delete(`/api/gear-items/${id}`)
}
