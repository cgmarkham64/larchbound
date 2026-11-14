import type { GearProduct } from '../../../lib/gear'
import type { ProductChanges } from '../../../lib/gearReview'
import { fmtItemWeight, type UnitSystem } from '../../../lib/units'
import { GEAR_CATEGORY_LABELS } from '../gear.constants'

export interface ChangeLine {
  field: string
  from: string
  to: string
  /** There was nothing before (a blank field, a new size), so there's nothing to strike out. */
  added?: boolean
}

const NONE = '—'
const SIDEDNESS_LABELS = { hard: 'Hard-sided', soft: 'Soft-sided' } as const

type Variant = { label: string; weightGrams?: number | null }

function sizesText(variants: Variant[], sys: UnitSystem): string {
  if (variants.length === 0) return 'One size'
  return variants.map((v) => sizeText(v, sys)).join(' · ')
}

const sizeText = (v: Variant, sys: UnitSystem) => `${v.label} ${fmtItemWeight(v.weightGrams, sys)}`

/** The size a suggested one replaces: the same id, or (sent without one) the same label, as the server matches it. */
function savedSize(size: NonNullable<ProductChanges['variants']>[number], saved: GearProduct['variants']) {
  return size.id ? saved.find((v) => v._id === size.id) : saved.find((v) => v.label.toLowerCase() === size.label.toLowerCase())
}

/** One line per size that changes, is added or is removed — not the whole list twice. */
const sizeLines: Describer = (p, c, sys) => {
  if (c.variants === undefined) return []
  const saved = p?.variants ?? []
  const kept = new Set<string>()
  const changed = c.variants.flatMap((size) => {
    const before = savedSize(size, saved)
    if (before) kept.add(before._id)
    if (!before) return [{ field: 'Size', from: 'New size', to: sizeText(size, sys), added: true }]
    const from = sizeText(before, sys)
    const to = sizeText(size, sys)
    return from === to ? [] : [{ field: 'Size', from, to }]
  })
  const removed = saved.filter((v) => !kept.has(v._id)).map((v) => ({ field: 'Size', from: sizeText(v, sys), to: 'Removed' }))
  return [...changed, ...removed]
}

const volumeText = (liters: number | null | undefined) => (liters == null ? null : `${liters} L`)

type Describer = (product: GearProduct | null, changes: ProductChanges, sys: UnitSystem) => ChangeLine | ChangeLine[] | null

const line = (field: string, from: string | null | undefined, to: string): ChangeLine => (from ? { field, from, to } : { field, from: NONE, to, added: true })

// In the order the form shows them; each gives nothing when its field isn't changed.
const DESCRIBERS: Describer[] = [
  (p, c) => (c.brand === undefined ? null : line('Brand', p?.brand, c.brand)),
  (p, c) => (c.name === undefined ? null : line('Name', p?.name, c.name)),
  (p, c) => (c.category === undefined ? null : line('Category', p && GEAR_CATEGORY_LABELS[p.category], GEAR_CATEGORY_LABELS[c.category])),
  (p, c, sys) => (c.weightGrams === undefined ? null : line('Weight', p && fmtItemWeight(p.weightGrams, sys), fmtItemWeight(c.weightGrams, sys))),
  sizeLines,
  (p, c) => (c.volumeL === undefined ? null : line('Volume', volumeText(p?.volumeL), `${c.volumeL} L`)),
  (p, c) => (c.sidedness === undefined ? null : line('Type', p?.sidedness && SIDEDNESS_LABELS[p.sidedness], SIDEDNESS_LABELS[c.sidedness])),
  (p, c) => (c.link === undefined ? null : line('Link', p?.link, c.link)),
]

/** A suggestion's changes as "field: from → to". */
export function describeChanges(product: GearProduct | null, changes: ProductChanges, sys: UnitSystem): ChangeLine[] {
  return DESCRIBERS.flatMap((describe) => describe(product, changes, sys) ?? [])
}

/** A product's weight at a glance: its one weight, or each size's. */
export function productWeightText(product: GearProduct, sys: UnitSystem): string {
  if (product.variants.length === 0) return fmtItemWeight(product.weightGrams, sys)
  return sizesText(product.variants, sys)
}
