import type { Types } from 'mongoose'
import { GearItem } from '../models/GearItem'
import { GearProduct } from '../models/GearProduct'
import { GearSuggestion } from '../models/GearSuggestion'
import { UserProfile } from '../models/UserProfile'
import { HttpError, isDuplicateKeyError } from '../utils/routeHelpers'
import { brandKey, isNearDuplicateName, nameTokens, searchKey } from '../utils/gearKeys'
import { droppedVariantIds, reconcileVariants } from '../utils/gearVariants'
import { parseProductChanges } from '../utils/gearProductInput'
import type { ProductChanges, ProductFields } from '../utils/gearProductInput'
import type { ProductSource, ProductStatus, SuggestionStatus } from '../utils/gearConstants'
import { checkAfterEdit, compareWithCatalog } from '../utils/gearCheck'
import { withAdminCheckQuota, withAiQuota } from './aiUsageService'
import { checkGearProduct, lookupGearProduct } from './gearLookupService'
import {
  clearSuggestionNotices, noticeNewSuggestion, raiseUnverifiedNotices, refreshUnverifiedNotices, type Actor,
} from './gearReviewNoticeService'

const SEARCH_RESULT_LIMIT = 20
const NEAR_DUPLICATE_LIMIT = 5
// How many same-brand names to compare against — far more than any brand has here.
const SAME_BRAND_SCAN_LIMIT = 200
const SUGGESTION_LIST_LIMIT = 100
// The whole catalog for the admin table — far more than it holds today; the client says when it's cut off.
export const ADMIN_CATALOG_LIMIT = 1000
// Brand order ignoring case, so a user-typed "big agnes" sorts with "Big Agnes", not after every capital.
const CASE_INSENSITIVE = { locale: 'en', strength: 2 }

function keysFor({ brand, name }: { brand: string; name: string }) {
  return { brandKey: brandKey(brand), searchKey: searchKey(brand, name) }
}

/** Products whose brand + name contain every word of `query`, verified first. */
export async function searchCatalog(query: string) {
  const words = nameTokens(query)
  if (words.length === 0) return []
  // nameTokens leaves only [a-z0-9], so each word is safe to use as a pattern.
  const filter = { $and: words.map((word) => ({ searchKey: { $regex: word } })) }
  // 'verified' sorts after 'unverified', so descending puts verified first.
  return GearProduct.find(filter).sort({ status: -1, brand: 1, name: 1 }).limit(SEARCH_RESULT_LIMIT).lean()
}

/** Same-brand products whose names look like this one ("Mariposa" for "Mariposa 60"). */
export async function findNearDuplicates(brand: string, name: string) {
  const sameBrand = await GearProduct.find({ brandKey: brandKey(brand) }).select('name').limit(SAME_BRAND_SCAN_LIMIT).lean()
  const ids = sameBrand
    .filter((product) => isNearDuplicateName(product.name, name))
    .slice(0, NEAR_DUPLICATE_LIMIT)
    .map((product) => product._id)
  return ids.length ? GearProduct.find({ _id: { $in: ids } }).lean() : []
}

async function duplicatesOf(fields: ProductFields, allowNearDuplicates: boolean) {
  const exact = await GearProduct.findOne(keysFor(fields)).lean()
  if (exact) return [exact]
  return allowNearDuplicates ? [] : findNearDuplicates(fields.brand, fields.name)
}

interface CreateOptions {
  /** Self-reported by the client (it came from the AI pre-fill) — provenance only, never trusted. */
  source: ProductSource
  /** The person saw the near-duplicates and says theirs is different. Exact matches are never allowed. */
  allowNearDuplicates: boolean
}

async function insertProduct(sub: string, fields: ProductFields, source: ProductSource) {
  const product = await GearProduct.create({
    ...fields, ...keysFor(fields), variants: reconcileVariants([], fields.variants), source, createdBySub: sub,
  })
  return product.toObject()
}

/** Adds a product to the shared catalog, unless it (or something like it) is already there. */
export async function createProduct(actor: Actor, fields: ProductFields, { source, allowNearDuplicates }: CreateOptions) {
  const duplicates = await duplicatesOf(fields, allowNearDuplicates)
  if (duplicates.length > 0) return { created: false as const, duplicates }
  try {
    const product = await insertProduct(actor.sub, fields, source)
    await raiseUnverifiedNotices(actor)
    return { created: true as const, product }
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err
    // Someone added the same product between the check and the insert.
    return { created: false as const, duplicates: await duplicatesOf(fields, true) }
  }
}

/** AI pre-fill for something the search didn't find, plus same-brand look-alikes already in the catalog. */
export async function lookupForCatalog(sub: string, query: string) {
  const lookup = await withAiQuota(sub, undefined, () => lookupGearProduct(query))
  const { brand, name } = lookup.product
  const duplicates = brand && name ? await findNearDuplicates(brand, name) : []
  return { ...lookup, duplicates }
}

export async function suggestChange(actor: Actor, productId: string, changes: ProductChanges, note?: string) {
  const product = await GearProduct.findById(productId).select('brand name variants').lean()
  if (!product) throw new HttpError(404, 'Product not found')
  // Refuse size ids from another product now, not when an admin approves.
  if (changes.variants) reconcileVariants(product.variants, changes.variants)
  const suggestion = await GearSuggestion.create({ productId, sub: actor.sub, changes, ...(note ? { note } : {}) })
  await noticeNewSuggestion(actor, { suggestionId: suggestion._id, productId: product._id, productLabel: `${product.brand} ${product.name}` })
  return suggestion.toObject()
}

async function namesBySub(subs: string[]): Promise<Map<string, string>> {
  const people = await UserProfile.find({ sub: { $in: subs } }).select('sub name').lean()
  return new Map(people.map((p) => [p.sub, p.name]))
}

/** Oldest first, each with the product it would change and who suggested it. */
export async function listSuggestions(status: SuggestionStatus) {
  const suggestions = await GearSuggestion.find({ status }).sort({ createdAt: 1 }).limit(SUGGESTION_LIST_LIMIT).lean()
  const [products, names] = await Promise.all([
    GearProduct.find({ _id: { $in: suggestions.map((s) => s.productId) } }).lean(),
    namesBySub(suggestions.map((s) => s.sub)),
  ])
  const productsById = new Map(products.map((p) => [String(p._id), p]))
  return suggestions.map((s) => ({
    ...s, product: productsById.get(String(s.productId)) ?? null, suggestedBy: names.get(s.sub) ?? null,
  }))
}

/** How many people have each product in their closet, by product id. */
async function ownerCounts(): Promise<Map<string, number>> {
  const rows: Array<{ _id: Types.ObjectId; owners: number }> = await GearItem.aggregate([
    { $match: { productId: { $ne: null } } },
    { $group: { _id: '$productId', owners: { $addToSet: '$ownerSub' } } },
    { $project: { owners: { $size: '$owners' } } },
  ])
  return new Map(rows.map((row) => [String(row._id), row.owners]))
}

/** Every catalog product A→Z by brand, with who added it and how many people own it — the admin Catalog tab. */
export async function listCatalogForAdmin() {
  const products = await GearProduct.find().select('+aiCheck').collation(CASE_INSENSITIVE).sort({ brand: 1, name: 1 }).limit(ADMIN_CATALOG_LIMIT).lean()
  const [owners, names] = await Promise.all([ownerCounts(), namesBySub(products.map((p) => p.createdBySub))])
  return products.map((p) => ({ ...p, owners: owners.get(String(p._id)) ?? 0, addedBy: names.get(p.createdBySub) ?? null }))
}

/** A size someone has in their closet can't be removed — their item would lose its size and weight. */
async function refuseDroppingOwnedSizes(productId: string, dropped: Types.ObjectId[]): Promise<void> {
  if (dropped.length === 0) return
  if (await GearItem.exists({ productId, variantId: { $in: dropped } })) {
    throw new HttpError(400, "That removes a size someone owns — keep it, or rename it instead")
  }
}

async function saveProduct(product: { save: () => Promise<unknown> }): Promise<void> {
  try {
    await product.save()
  } catch (err) {
    if (isDuplicateKeyError(err)) throw new HttpError(409, 'Another catalog product already has this brand and name')
    throw err
  }
}

/** An admin setting a product's status — verifying it, or sending it back for review. */
interface StatusChange {
  status: ProductStatus
  by: Actor
}

/** Sending a verified product back alerts the other admins; anything else just recounts. */
function noticeStatusChange(wasUnverified: boolean, { status, by }: StatusChange): Promise<void> {
  return status === 'unverified' && !wasUnverified ? raiseUnverifiedNotices(by) : refreshUnverifiedNotices()
}

type ProductDoc = NonNullable<Awaited<ReturnType<typeof findForEdit>>>

const findForEdit = (productId: string) => GearProduct.findById(productId).select('+aiCheck')

/** An edit to the product's fields: a new specs revision, and its AI check trimmed to the untouched fields. */
function markSpecsEdited(product: ProductDoc, editedKeys: string[]): void {
  if (editedKeys.length === 0) return
  product.set('specsRevision', (product.specsRevision ?? 0) + 1)
  const { aiCheck } = product.toObject()
  product.set('aiCheck', aiCheck ? checkAfterEdit(aiCheck, editedKeys) : undefined)
}

/** Applies field changes and/or a new status, keeping size ids. */
export async function editProduct(productId: string, changes: ProductChanges, statusChange?: StatusChange) {
  const product = await findForEdit(productId)
  if (!product) throw new HttpError(404, 'Product not found')
  const { variants, ...fields } = changes
  if (variants) {
    const next = reconcileVariants(product.variants, variants)
    await refuseDroppingOwnedSizes(productId, droppedVariantIds(product.variants, next))
    product.set('variants', next)
  }
  product.set(fields)
  product.set(keysFor(product))
  markSpecsEdited(product, Object.keys(changes))
  const wasUnverified = product.status === 'unverified'
  if (statusChange) product.set('status', statusChange.status)
  await saveProduct(product)
  if (statusChange) await noticeStatusChange(wasUnverified, statusChange)
  return product.toObject()
}

/** Marks a pending suggestion reviewed; the status filter stops two admins reviewing it at once. */
async function claimPending(suggestionId: string, review: { status: SuggestionStatus; reviewedBySub: string; reviewNote?: string }) {
  const suggestion = await GearSuggestion.findOneAndUpdate(
    { _id: suggestionId, status: 'pending' }, review, { returnDocument: 'after', runValidators: true },
  ).lean()
  if (!suggestion) throw new HttpError(404, 'No pending suggestion with that id')
  return suggestion
}

/** Applies the suggestion to the product for everyone. */
export async function approveSuggestion(adminSub: string, suggestionId: string) {
  const suggestion = await claimPending(suggestionId, { status: 'approved', reviewedBySub: adminSub })
  let product
  try {
    product = await editProduct(String(suggestion.productId), parseProductChanges(suggestion.changes))
  } catch (err) {
    // No transactions outside Atlas — hand the suggestion back so it can be retried or rejected.
    await GearSuggestion.updateOne({ _id: suggestionId }, { status: 'pending', $unset: { reviewedBySub: 1 } })
    throw err
  }
  await clearSuggestionNotices(suggestionId)
  return product
}

export async function rejectSuggestion(adminSub: string, suggestionId: string, reviewNote?: string) {
  const suggestion = await claimPending(suggestionId, { status: 'rejected', reviewedBySub: adminSub, ...(reviewNote ? { reviewNote } : {}) })
  await clearSuggestionNotices(suggestionId)
  return suggestion
}

/** How many products need an admin: unverified, or with a suggestion waiting — the Catalog tab's count. */
export async function countNeedingReview(): Promise<number> {
  const suggested = await GearSuggestion.distinct('productId', { status: 'pending' })
  return GearProduct.countDocuments({ $or: [{ status: 'unverified' }, { _id: { $in: suggested } }] })
}

/**
 * An admin's AI check of a product against its maker's specs, saved on the product: a verdict,
 * the corrections and fill-ins to apply, and the pages it read. Charged to the admins' own pool.
 */
export async function checkProductWithAi(admin: Actor, productId: string) {
  const product = await GearProduct.findById(productId).lean()
  if (!product) throw new HttpError(404, 'Product not found')
  const target = { brand: product.brand, name: product.name, category: product.category, sizeLabels: product.variants.map((v) => v.label) }
  const result = await withAdminCheckQuota(() => checkGearProduct(target))
  const { verdict, changes } = compareWithCatalog(product, result.found, result.confidence !== 'low')
  const aiCheck = { checkedAt: new Date(), checkedBySub: admin.sub, verdict, confidence: result.confidence, changes, sources: result.sources }
  // Saved only if nobody edited the product's fields during the check (verifying it doesn't count).
  const saved = await GearProduct.updateOne({ _id: productId, specsRevision: product.specsRevision ?? null }, { $set: { aiCheck } })
  if (saved.matchedCount === 0) throw new HttpError(409, 'The product changed while it was being checked — check it again')
  return aiCheck
}
