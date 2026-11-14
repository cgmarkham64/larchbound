import type { GearItem, GearItemInput, NewProduct, ProductPrefill } from '../../lib/gear'
import { fromDisplayItemWeight, toDisplayItemWeight, type UnitSystem } from '../../lib/units'
import { EMPTY_MINE, type HomemadeValues, type MineValues, type NewProductValues } from './gearForms.schema'

// Characters of an ISO timestamp that are its calendar date. Purchase dates are
// sent as yyyy-mm-dd and stored as UTC midnight, so this is a round trip, not a
// local-day conversion.
const ISO_DATE_LENGTH = 10

/** A weight text box → grams; blank or not a number → nothing. */
export function textToGrams(text: string, sys: UnitSystem): number | undefined {
  const value = Number(text)
  return text.trim() === '' || !Number.isFinite(value) ? undefined : fromDisplayItemWeight(value, sys)
}

const catalogKey = ({ brand, name }: { brand: string; name: string }) =>
  `${brand}${name}`.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Same brand and name, ignoring case, spacing and punctuation — the catalog refuses these outright. */
export function isSameProduct(a: { brand: string; name: string }, b: { brand: string; name: string }): boolean {
  return catalogKey(a) === catalogKey(b)
}

function textToNumber(text: string): number | undefined {
  return text.trim() === '' ? undefined : Number(text)
}

export function gramsToText(grams: number | null | undefined, sys: UnitSystem): string {
  return grams == null ? '' : toDisplayItemWeight(grams, sys)
}

/** The owner's fields, ready for the API. `variantId` is resolved by the caller. */
export function mineToInput(values: MineValues, sys: UnitSystem): GearItemInput {
  const weightGrams = textToGrams(values.weight, sys)
  return {
    overrides: weightGrams === undefined ? {} : { weightGrams },
    color: values.color.trim() || null,
    notes: values.notes.trim() || null,
    purchaseDate: values.purchaseDate || null,
    defaultUse: values.defaultUse,
  }
}

export function homemadeToInput(values: HomemadeValues, sys: UnitSystem): GearItemInput {
  const mine = mineToInput(values, sys)
  return { ...mine, overrides: { ...mine.overrides, name: values.name.trim(), category: values.category } }
}

export function toNewProduct(values: NewProductValues, sys: UnitSystem): NewProduct {
  const link = values.link.trim()
  return {
    brand: values.brand.trim(),
    name: values.productName.trim(),
    category: values.category,
    variants: values.sizes.map((s) => ({ label: s.label.trim(), weightGrams: textToGrams(s.weight, sys) })),
    ...(link ? { link } : {}),
    ...(values.sizes.length === 0 ? { weightGrams: textToGrams(values.catalogWeight, sys) } : {}),
    volumeL: textToNumber(values.volumeL),
    ...(values.category === 'food-storage' && values.sidedness ? { sidedness: values.sidedness } : {}),
  }
}

/** The add form's starting values: an AI pre-fill, or just what the person searched for. */
export function prefillToValues(prefill: ProductPrefill, query: string, sys: UnitSystem): NewProductValues {
  const sizes = (prefill.variants ?? []).map((v) => ({ label: v.label, weight: gramsToText(v.weightGrams, sys) }))
  return {
    ...EMPTY_MINE,
    brand: prefill.brand ?? '',
    productName: prefill.name ?? (prefill.brand ? '' : query.trim()),
    category: prefill.category ?? 'other',
    link: prefill.link ?? '',
    catalogWeight: gramsToText(prefill.weightGrams, sys),
    volumeL: prefill.volumeL == null ? '' : String(prefill.volumeL),
    sidedness: prefill.sidedness ?? '',
    sizes,
    variant: sizes.length === 1 ? sizes[0].label : '',
  }
}

/** An owned item's current fields, for the edit form. */
export function itemToMineValues(item: GearItem, sys: UnitSystem): MineValues {
  return {
    variant: item.variantId ?? '',
    color: item.color ?? '',
    weight: gramsToText(item.overrides.weightGrams, sys),
    defaultUse: item.defaultUse,
    notes: item.notes ?? '',
    purchaseDate: item.purchaseDate ? item.purchaseDate.slice(0, ISO_DATE_LENGTH) : '',
  }
}

/**
 * The edit's overrides, which replace the item's whole. The weight box shows a
 * rounded copy of the saved weight, so the typed weight only counts if the
 * person changed it — otherwise every save would nudge the stored grams.
 */
export function editedOverrides(item: GearItem, typed: GearItemInput['overrides'] = {}, weightChanged: boolean): GearItemInput['overrides'] {
  const { name, category, weightGrams: savedWeight } = item.overrides
  const { weightGrams: typedWeight, ...typedLabels } = typed
  const weightGrams = weightChanged ? typedWeight : savedWeight
  return {
    ...(name ? { name } : {}),
    ...(category ? { category } : {}),
    ...typedLabels,
    ...(weightGrams === undefined ? {} : { weightGrams }),
  }
}
