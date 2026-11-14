import type { GearProduct } from '../../lib/gear'
import type { ProductChanges } from '../../lib/gearReview'
import type { UnitSystem } from '../../lib/units'
import { gramsToText, textToGrams } from './gearForms.helpers'
import type { ProductEditValues } from './gearForms.schema'

type Size = ProductEditValues['sizes'][number]

/** A catalog product's current fields, for the edit / suggest form. */
export function productToValues(product: GearProduct, sys: UnitSystem): ProductEditValues {
  return {
    brand: product.brand,
    productName: product.name,
    category: product.category,
    link: product.link ?? '',
    catalogWeight: gramsToText(product.weightGrams, sys),
    volumeL: product.volumeL == null ? '' : String(product.volumeL),
    sidedness: product.sidedness ?? '',
    sizes: product.variants.map((v) => ({ label: v.label, weight: gramsToText(v.weightGrams, sys), variantId: v._id })),
    note: '',
  }
}

function sizesChanged(before: Size[], after: Size[]): boolean {
  return before.length !== after.length || after.some((size, i) =>
    size.label.trim() !== before[i].label || size.weight.trim() !== before[i].weight || size.variantId !== before[i].variantId)
}

/**
 * A size for the API, keeping its saved grams unless a new weight was typed: the box shows a rounded
 * copy, and a box left blank keeps the weight too — a cleared box never wipes a size's weight.
 */
function toVariant(size: Size, product: GearProduct, sys: UnitSystem): NonNullable<ProductChanges['variants']>[number] {
  const saved = product.variants.find((v) => v._id === size.variantId)
  const typed = size.weight.trim()
  const weightKept = saved && (typed === '' || typed === gramsToText(saved.weightGrams, sys))
  const weightGrams = weightKept ? (saved.weightGrams ?? undefined) : textToGrams(typed, sys)
  return {
    ...(size.variantId ? { id: size.variantId } : {}),
    label: size.label.trim(),
    ...(weightGrams === undefined ? {} : { weightGrams }),
  }
}

function textChanges(before: ProductEditValues, after: ProductEditValues): ProductChanges {
  const changes: ProductChanges = {}
  const brand = after.brand.trim()
  const name = after.productName.trim()
  const link = after.link.trim()
  if (brand !== before.brand) changes.brand = brand
  if (name !== before.productName) changes.name = name
  if (after.category !== before.category) changes.category = after.category
  if (link && link !== before.link) changes.link = link
  return changes
}

function measureChanges(before: ProductEditValues, after: ProductEditValues, sys: UnitSystem): ProductChanges {
  const changes: ProductChanges = {}
  const weightGrams = textToGrams(after.catalogWeight, sys)
  if (after.sizes.length === 0 && after.catalogWeight.trim() !== before.catalogWeight && weightGrams !== undefined) changes.weightGrams = weightGrams
  const volume = after.volumeL.trim()
  if (volume && volume !== before.volumeL) changes.volumeL = Number(volume)
  if (after.category === 'food-storage' && after.sidedness && after.sidedness !== before.sidedness) changes.sidedness = after.sidedness
  return changes
}

/**
 * Only what the form changed. A blanked field is left alone, not cleared: the
 * catalog can't unset a field, so a product never loses a weight or link this way.
 */
export function productChanges(product: GearProduct, before: ProductEditValues, after: ProductEditValues, sys: UnitSystem): ProductChanges {
  return {
    ...textChanges(before, after),
    ...measureChanges(before, after, sys),
    ...(sizesChanged(before.sizes, after.sizes) ? { variants: after.sizes.map((s) => toVariant(s, product, sys)) } : {}),
  }
}
