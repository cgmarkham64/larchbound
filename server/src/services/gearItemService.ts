import { Types } from 'mongoose'
import { GearItem } from '../models/GearItem'
import { GearProduct } from '../models/GearProduct'
import { HttpError } from '../utils/routeHelpers'
import type { GearItemChanges, GearItemCreate } from '../utils/gearItemInput'
import { logger, toError } from '../utils/logger'
import { removeGearFromLoadouts } from './loadoutService'

// Shown if an item's catalog product ever disappears and it has no name of its own.
const UNKNOWN_ITEM_NAME = 'Unknown item'
const FALLBACK_CATEGORY = 'other'

interface VariantView { _id: Types.ObjectId; label: string; weightGrams?: number | null }
interface ProductView { name: string; brand: string; category: string; weightGrams?: number | null; variants: VariantView[] }
interface ItemView {
  variantId?: Types.ObjectId | null
  overrides?: { name?: string | null; brand?: string | null; category?: string | null; weightGrams?: number | null } | null
}

/** What the owner sees: their overrides first, then the size they own, then the catalog product. */
export interface ResolvedGear {
  name: string
  brand: string | null
  category: string
  weightGrams: number | null
  /** The catalog's weight for this item's size — what everyone else sees. */
  catalogWeightGrams: number | null
  /** The owner's weight differs from the catalog's (e.g. they cut it down). */
  modified: boolean
}

function catalogWeight(product: ProductView, variantId: Types.ObjectId | null | undefined): number | null {
  const variant = variantId ? product.variants.find((v) => v._id.equals(variantId)) : undefined
  return variant?.weightGrams ?? product.weightGrams ?? null
}

function resolveLabels(overrides: NonNullable<ItemView['overrides']>, product: ProductView | null) {
  return {
    name: overrides.name ?? product?.name ?? UNKNOWN_ITEM_NAME,
    brand: overrides.brand ?? product?.brand ?? null,
    category: overrides.category ?? product?.category ?? FALLBACK_CATEGORY,
  }
}

export function resolveGear(item: ItemView, product: ProductView | null): ResolvedGear {
  const overrides = item.overrides ?? {}
  const catalogWeightGrams = product ? catalogWeight(product, item.variantId) : null
  const ownWeight = overrides.weightGrams ?? null
  return {
    ...resolveLabels(overrides, product),
    weightGrams: ownWeight ?? catalogWeightGrams,
    catalogWeightGrams,
    modified: product !== null && ownWeight !== null && ownWeight !== catalogWeightGrams,
  }
}

async function productsById(ids: Array<Types.ObjectId | null | undefined>) {
  const wanted = ids.filter((id): id is Types.ObjectId => Boolean(id))
  const products = wanted.length ? await GearProduct.find({ _id: { $in: wanted } }).lean() : []
  return new Map(products.map((p) => [String(p._id), p]))
}

type ProductLean = NonNullable<Awaited<ReturnType<typeof findProduct>>>

function findProduct(productId: Types.ObjectId | string) {
  return GearProduct.findById(productId).lean()
}

function withProduct<T extends ItemView>(item: T, product: ProductLean | null) {
  return { ...item, product, resolved: resolveGear(item, product) }
}

/** A catalog product with sizes needs one picked; a product without sizes, or a homemade item, can't have one. */
function checkVariant(product: ProductLean | null, variantId: string | undefined): void {
  if (!product || product.variants.length === 0) {
    if (variantId) throw new HttpError(400, 'This product has no sizes')
    return
  }
  if (!variantId) throw new HttpError(400, 'Pick a size')
  if (!product.variants.some((v) => v._id.equals(variantId))) throw new HttpError(400, 'Unknown size for this product')
}

/** The caller's closet, each item with its catalog product and resolved name/weight. */
export async function listMyGear(sub: string) {
  const items = await GearItem.find({ ownerSub: sub }).sort({ createdAt: 1 }).lean()
  const products = await productsById(items.map((item) => item.productId))
  return items.map((item) => withProduct(item, products.get(String(item.productId)) ?? null))
}

/** Those of `ids` that are the caller's own closet items, resolved; anyone else's are left out. */
export async function findMyGearItems(sub: string, ids: Array<Types.ObjectId | string>) {
  if (ids.length === 0) return []
  const items = await GearItem.find({ _id: { $in: ids }, ownerSub: sub }).lean()
  const products = await productsById(items.map((item) => item.productId))
  return items.map((item) => withProduct(item, products.get(String(item.productId)) ?? null))
}

async function findOwnItem(sub: string, itemId: string) {
  const item = await GearItem.findOne({ _id: itemId, ownerSub: sub })
  if (!item) throw new HttpError(404, 'Gear item not found')
  return item
}

export async function getMyGearItem(sub: string, itemId: string) {
  const item = (await findOwnItem(sub, itemId)).toObject()
  return withProduct(item, item.productId ? await findProduct(item.productId) : null)
}

/** Null means "clear it" on an update; on a create there's nothing to clear. */
function createFields({ color, notes, purchaseDate, ...rest }: GearItemCreate) {
  return {
    ...rest,
    ...(color ? { color } : {}),
    ...(notes ? { notes } : {}),
    ...(purchaseDate ? { purchaseDate } : {}),
  }
}

export async function createGearItem(sub: string, input: GearItemCreate) {
  const product = input.productId ? await findProduct(input.productId) : null
  if (input.productId && !product) throw new HttpError(400, 'Unknown catalog product')
  checkVariant(product, input.variantId)
  const item = await GearItem.create({ ...createFields(input), ownerSub: sub })
  return withProduct(item.toObject(), product)
}

export async function updateGearItem(sub: string, itemId: string, changes: GearItemChanges) {
  const item = await findOwnItem(sub, itemId)
  const product = item.productId ? await findProduct(item.productId) : null
  if (changes.variantId !== undefined) checkVariant(product, changes.variantId)
  if (!item.productId && changes.overrides && (!changes.overrides.name || !changes.overrides.category)) {
    throw new HttpError(400, 'A homemade item needs a name and category')
  }
  for (const [path, value] of Object.entries(changes)) item.set(path, value ?? undefined)
  await item.save()
  return withProduct(item.toObject(), product)
}

/** Deletes the item and takes it out of the owner's loadouts. Trips keep their own copies (PlanGear). */
export async function deleteGearItem(sub: string, itemId: string): Promise<void> {
  const { deletedCount } = await GearItem.deleteOne({ _id: itemId, ownerSub: sub })
  if (deletedCount === 0) throw new HttpError(404, 'Gear item not found')
  // The item is gone either way, so a failure here isn't the caller's error. The
  // dangling entries are harmless — the client skips entries whose item is gone,
  // and the next save of that loadout drops them — so log it and carry on.
  try {
    await removeGearFromLoadouts(sub, itemId)
  } catch (err) {
    logger.warn({ err: toError(err), itemId }, 'Removing a deleted gear item from loadouts failed')
  }
}
