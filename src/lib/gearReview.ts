import { z } from 'zod'
import { api } from './api'
import { gearProductSchema, type NewProduct } from './gear'
import { GEAR_CATEGORIES } from '../types'

// Catalog corrections: anyone suggests one; admins review suggestions and unverified products.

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
  changes: changesSchema,
  note: z.string().nullish().transform((v) => v ?? null),
  suggestedBy: z.string().nullish().transform((v) => v ?? null),
  createdAt: z.string().catch(''),
  product: gearProductSchema.nullable().catch(null),
})

export type GearSuggestion = z.infer<typeof suggestionSchema>

const unverifiedProductSchema = gearProductSchema.extend({
  source: z.enum(['user', 'ai']).catch('user'),
  createdAt: z.string().catch(''),
})

export type UnverifiedProduct = z.infer<typeof unverifiedProductSchema>

export async function suggestCorrection(productId: string, changes: ProductChanges, note: string): Promise<void> {
  await api.post(`/api/gear/catalog/${productId}/suggestions`, { changes, ...(note.trim() ? { note: note.trim() } : {}) })
}

// ─── Admin ────────────────────────────────────────────────────────────────────

export async function fetchSuggestions(): Promise<GearSuggestion[]> {
  const { data } = await api.get<unknown>('/api/gear/suggestions')
  return z.array(suggestionSchema).parse(data)
}

export async function fetchUnverified(): Promise<UnverifiedProduct[]> {
  const { data } = await api.get<unknown>('/api/gear/unverified')
  return z.array(unverifiedProductSchema).parse(data)
}

export async function approveSuggestion(id: string): Promise<void> {
  await api.post(`/api/gear/suggestions/${id}/approve`)
}

export async function rejectSuggestion(id: string, note: string): Promise<void> {
  await api.post(`/api/gear/suggestions/${id}/reject`, note.trim() ? { note: note.trim() } : {})
}

/** Edits a product directly and/or verifies it. */
export async function editCatalogProduct(id: string, edit: { changes?: ProductChanges; verify?: boolean }): Promise<void> {
  const hasChanges = edit.changes && Object.keys(edit.changes).length > 0
  await api.patch(`/api/gear/catalog/${id}`, {
    ...(hasChanges ? { changes: edit.changes } : {}),
    ...(edit.verify ? { status: 'verified' } : {}),
  })
}
