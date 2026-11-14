import { z } from 'zod'
import { api } from './api'
import { gearProductSchema, type GearProduct, type NewProduct } from './gear'
import { GEAR_CATEGORIES } from '../types'

// Catalog corrections: anyone suggests one; admins review them, and unverified products, on the Catalog tab.

/** A partial product edit. A size keeps its `id`, so closet items that own it stay linked. */
export type ProductChanges = Partial<Omit<NewProduct, 'variants'>> & {
  variants?: Array<{ id?: string; label: string; weightGrams?: number }>
}

// Validated server-side on the way in, so a field only drops out here if the catalog changed shape.
const changesSchema = z.object({
  name: z.string().optional(),
  brand: z.string().optional(),
  category: z.enum(GEAR_CATEGORIES).optional().catch(undefined),
  link: z.string().optional(),
  weightGrams: z.number().optional(),
  variants: z.array(z.object({
    id: z.string().optional(), label: z.string(), weightGrams: z.number().optional(),
  })).optional().catch(undefined),
  sidedness: z.enum(['hard', 'soft']).optional().catch(undefined),
  volumeL: z.number().optional(),
}).catch({})

const suggestionSchema = z.object({
  _id: z.string(),
  productId: z.string(),
  changes: changesSchema,
  note: z.string().nullish().transform((v) => v ?? null),
  suggestedBy: z.string().nullish().transform((v) => v ?? null),
  createdAt: z.string().catch(''),
  product: gearProductSchema.nullable().catch(null),
})

export type GearSuggestion = z.infer<typeof suggestionSchema>

const aiCheckSchema = z.object({
  checkedAt: z.string(),
  verdict: z.enum(['matches', 'differs', 'filled', 'unconfirmed']),
  confidence: z.enum(['high', 'medium', 'low']).catch('low'),
  /** Corrections and fill-ins from the maker's specs, ready to apply. */
  changes: changesSchema,
  sources: z.array(z.object({ url: z.string(), title: z.string().catch('') })).catch([]),
})

/** An admin's AI check of a product against its maker's specs. */
export type AiCheck = z.infer<typeof aiCheckSchema>

const catalogProductSchema = gearProductSchema.extend({
  source: z.enum(['user', 'ai']).catch('user'),
  createdAt: z.string().catch(''),
  /** How many people have it in their closet. */
  owners: z.number().catch(0),
  addedBy: z.string().nullish().transform((v) => v ?? null),
  aiCheck: aiCheckSchema.nullish().catch(null).transform((v) => v ?? null),
})

/** A product as the admin Catalog table shows it. */
export type CatalogProduct = z.infer<typeof catalogProductSchema>

/** Unverified, or with a suggestion waiting (`suggested` holds those products' ids). */
export function needsReview(product: CatalogProduct, suggested: { has: (productId: string) => boolean }): boolean {
  return product.status === 'unverified' || suggested.has(product._id)
}

/** Mirrors ADMIN_CATALOG_LIMIT in server/src/services/gearCatalogService.ts — a full page means the list was cut off. */
export const ADMIN_CATALOG_LIMIT = 1000

export async function suggestCorrection(productId: string, changes: ProductChanges, note: string): Promise<void> {
  await api.post(`/api/gear/catalog/${productId}/suggestions`, { changes, ...(note.trim() ? { note: note.trim() } : {}) })
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export async function fetchSuggestions(): Promise<GearSuggestion[]> {
  const { data } = await api.get<unknown>('/api/gear/suggestions')
  return z.array(suggestionSchema).parse(data)
}

export async function fetchCatalog(): Promise<CatalogProduct[]> {
  const { data } = await api.get<unknown>('/api/gear/products')
  return z.array(catalogProductSchema).parse(data)
}

/** How many products need review — the Catalog tab's count, without loading the catalog. */
export async function fetchNeedsReviewCount(): Promise<number> {
  const { data } = await api.get<unknown>('/api/gear/review-count')
  return z.object({ needsReview: z.number() }).parse(data).needsReview
}

export async function approveSuggestion(id: string): Promise<void> {
  await api.post(`/api/gear/suggestions/${id}/approve`)
}

export async function rejectSuggestion(id: string, note: string): Promise<void> {
  await api.post(`/api/gear/suggestions/${id}/reject`, note.trim() ? { note: note.trim() } : {})
}

/** Looks the product up on its maker's site and saves the result on it — charged to the admins' monthly checks. */
export async function checkCatalogProduct(id: string): Promise<AiCheck> {
  const { data } = await api.post<unknown>(`/api/gear/catalog/${id}/check`)
  return aiCheckSchema.parse(data)
}

export type ProductStatus = GearProduct['status']

/** Edits a product directly and/or sets its status (verifying it, or sending it back for review). */
export async function editCatalogProduct(id: string, edit: { changes?: ProductChanges; status?: ProductStatus }): Promise<void> {
  const hasChanges = edit.changes && Object.keys(edit.changes).length > 0
  await api.patch(`/api/gear/catalog/${id}`, {
    ...(hasChanges ? { changes: edit.changes } : {}),
    ...(edit.status ? { status: edit.status } : {}),
  })
}
