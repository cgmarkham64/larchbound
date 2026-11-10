import { Types } from 'mongoose'
import { GearProduct } from '../models/GearProduct'
import { GearSuggestion } from '../models/GearSuggestion'
import { HttpError } from '../utils/routeHelpers'
import { brandKey, isNearDuplicateName, nameTokens, searchKey } from '../utils/gearKeys'
import { parseProductChanges } from '../utils/gearProductInput'
import type { ProductChanges, ProductFields, VariantInput } from '../utils/gearProductInput'
import type { ProductSource, ProductStatus, SuggestionStatus } from '../utils/gearConstants'

const SEARCH_RESULT_LIMIT = 20
const NEAR_DUPLICATE_LIMIT = 5
// How many same-brand products to compare names against — far more than any brand has here.
const SAME_BRAND_SCAN_LIMIT = 200
const SUGGESTION_LIST_LIMIT = 100

function keysFor({ brand, name }: { brand: string; name: string }) {
  return { brandKey: brandKey(brand), searchKey: searchKey(brand, name) }
}

function toVariantDocs(variants: VariantInput[]) {
  return variants.map(({ id, label, weightGrams }) => ({
    ...(id ? { _id: new Types.ObjectId(id) } : {}),
    label,
    ...(weightGrams === undefined ? {} : { weightGrams }),
  }))
}

/**
 * Products whose brand + name contain every word of `query`, verified first.
 * A status alone (no words) lists that status — the admin's unverified queue.
 */
export async function searchCatalog(query: string, status?: ProductStatus) {
  const words = nameTokens(query)
  if (words.length === 0 && !status) return []
  // nameTokens leaves only [a-z0-9], so each word is safe to use as a pattern.
  const wordFilters = words.map((word) => ({ searchKey: { $regex: word } }))
  const filter = {
    ...(status ? { status } : {}),
    ...(wordFilters.length ? { $and: wordFilters } : {}),
  }
  // 'verified' sorts after 'unverified', so descending puts verified first.
  return GearProduct.find(filter).sort({ status: -1, brand: 1, name: 1 }).limit(SEARCH_RESULT_LIMIT).lean()
}

/** Same-brand products whose names look like this one ("Mariposa" for "Mariposa 60"). */
export async function findNearDuplicates(brand: string, name: string) {
  const sameBrand = await GearProduct.find({ brandKey: brandKey(brand) }).limit(SAME_BRAND_SCAN_LIMIT).lean()
  return sameBrand.filter((product) => isNearDuplicateName(product.name, name)).slice(0, NEAR_DUPLICATE_LIMIT)
}

async function duplicatesOf(fields: ProductFields, allowNearDuplicates: boolean) {
  const exact = await GearProduct.findOne(keysFor(fields)).lean()
  if (exact) return [exact]
  return allowNearDuplicates ? [] : findNearDuplicates(fields.brand, fields.name)
}

interface CreateOptions {
  source: ProductSource
  /** The person saw the near-duplicates and says theirs is different. Exact matches are never allowed. */
  allowNearDuplicates: boolean
}

/** Adds a product to the shared catalog, unless it (or something like it) is already there. */
export async function createProduct(sub: string, fields: ProductFields, { source, allowNearDuplicates }: CreateOptions) {
  const duplicates = await duplicatesOf(fields, allowNearDuplicates)
  if (duplicates.length > 0) return { created: false as const, duplicates }
  const product = await GearProduct.create({
    ...fields, ...keysFor(fields), variants: toVariantDocs(fields.variants), source, createdBySub: sub,
  })
  return { created: true as const, product: product.toObject() }
}

export async function suggestChange(sub: string, productId: string, changes: ProductChanges, note?: string) {
  if (!(await GearProduct.exists({ _id: productId }))) throw new HttpError(404, 'Product not found')
  const suggestion = await GearSuggestion.create({ productId, sub, changes, ...(note ? { note } : {}) })
  return suggestion.toObject()
}

/** Oldest first, each with the product it would change. */
export async function listSuggestions(status: SuggestionStatus) {
  const suggestions = await GearSuggestion.find({ status }).sort({ createdAt: 1 }).limit(SUGGESTION_LIST_LIMIT).lean()
  const products = await GearProduct.find({ _id: { $in: suggestions.map((s) => s.productId) } }).lean()
  const productsById = new Map(products.map((p) => [String(p._id), p]))
  return suggestions.map((s) => ({ ...s, product: productsById.get(String(s.productId)) ?? null }))
}

/** Applies field changes and/or a new status (an admin verifying a product). Keeps variant ids it's given. */
export async function editProduct(productId: string, changes: ProductChanges, status?: ProductStatus) {
  const product = await GearProduct.findById(productId)
  if (!product) throw new HttpError(404, 'Product not found')
  const { variants, ...fields } = changes
  product.set(fields)
  if (variants) product.set('variants', toVariantDocs(variants))
  product.set(keysFor(product))
  if (status) product.set('status', status)
  await product.save()
  return product.toObject()
}

/** Marks a pending suggestion reviewed; the status filter stops two admins reviewing it at once. */
async function claimPending(suggestionId: string, review: { status: SuggestionStatus; reviewedBySub: string; reviewNote?: string }) {
  const suggestion = await GearSuggestion.findOneAndUpdate(
    { _id: suggestionId, status: 'pending' }, review, { new: true, runValidators: true },
  ).lean()
  if (!suggestion) throw new HttpError(404, 'No pending suggestion with that id')
  return suggestion
}

/** Applies the suggestion to the product for everyone. */
export async function approveSuggestion(adminSub: string, suggestionId: string) {
  const suggestion = await claimPending(suggestionId, { status: 'approved', reviewedBySub: adminSub })
  try {
    return await editProduct(String(suggestion.productId), parseProductChanges(suggestion.changes))
  } catch (err) {
    // No transactions outside Atlas — hand the suggestion back so it can be retried or rejected.
    await GearSuggestion.updateOne({ _id: suggestionId }, { status: 'pending', $unset: { reviewedBySub: 1 } })
    throw err
  }
}

export function rejectSuggestion(adminSub: string, suggestionId: string, reviewNote?: string) {
  return claimPending(suggestionId, { status: 'rejected', reviewedBySub: adminSub, ...(reviewNote ? { reviewNote } : {}) })
}
