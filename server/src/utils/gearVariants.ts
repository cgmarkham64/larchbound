import { Types } from 'mongoose'
import { HttpError } from './routeHelpers'
import type { VariantInput } from './gearProductInput'

// Closet items point at a product's size by its _id, so an edit to a product's
// sizes must keep the ids of the sizes it keeps — whether or not the edit sent them.

interface StoredVariant {
  _id: Types.ObjectId
  label: string
}

export interface VariantDoc {
  _id: Types.ObjectId
  label: string
  weightGrams?: number
}

/** An id it was sent, else the id of the unclaimed existing size with the same label, else a new one. */
function idFor(variant: VariantInput, existing: StoredVariant[], claimed: Set<string>): Types.ObjectId {
  if (variant.id) return new Types.ObjectId(variant.id)
  const label = variant.label.toLowerCase()
  const sameLabel = existing.find((e) => e.label.toLowerCase() === label && !claimed.has(String(e._id)))
  if (!sameLabel) return new Types.ObjectId()
  claimed.add(String(sameLabel._id))
  return sameLabel._id
}

/** The product's next sizes. Ids sent must be this product's own (none, for a new product). */
export function reconcileVariants(existing: StoredVariant[], incoming: VariantInput[]): VariantDoc[] {
  const existingIds = new Set(existing.map((v) => String(v._id)))
  const claimed = new Set(incoming.flatMap((v) => (v.id ? [v.id] : [])))
  const foreign = [...claimed].find((id) => !existingIds.has(id))
  if (foreign) throw new HttpError(400, `Size ${foreign} isn't one of this product's`)
  return incoming.map((variant) => ({
    _id: idFor(variant, existing, claimed),
    label: variant.label,
    ...(variant.weightGrams === undefined ? {} : { weightGrams: variant.weightGrams }),
  }))
}

/** Ids of existing sizes that `next` leaves out. */
export function droppedVariantIds(existing: StoredVariant[], next: VariantDoc[]): Types.ObjectId[] {
  const kept = new Set(next.map((v) => String(v._id)))
  return existing.map((v) => v._id).filter((id) => !kept.has(String(id)))
}
