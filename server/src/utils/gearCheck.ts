import type { GearCategory, Sidedness } from './gearConstants'
import type { ProductChanges, VariantInput } from './gearProductInput'

// Compares what an AI check found on the maker's page with a catalog product, and turns it into
// the changes an admin can apply: corrections where the catalog disagrees, and fill-ins where it
// has nothing. Brand, name and category are what the check searched by, so they're never changed.

export const CHECK_VERDICTS = ['matches', 'differs', 'unconfirmed'] as const
export type CheckVerdict = (typeof CHECK_VERDICTS)[number]

// Listed weights round, and makers re-weigh between runs, so a few grams either way is the same weight.
const WEIGHT_TOLERANCE_GRAMS = 5
const WEIGHT_TOLERANCE_RATIO = 0.02
const VOLUME_TOLERANCE_LITERS = 1
const VOLUME_CATEGORIES: ReadonlySet<GearCategory> = new Set(['pack', 'food-storage', 'water'])

/** The catalog product as it stands. */
export interface CatalogSnapshot {
  category: GearCategory
  link?: string | null
  weightGrams?: number | null
  variants: Array<{ _id: unknown; label: string; weightGrams?: number | null }>
  sidedness?: Sidedness | null
  volumeL?: number | null
}

export interface CheckOutcome {
  verdict: CheckVerdict
  /** Corrections and fill-ins, ready for editProduct. Empty when nothing needs changing (or nothing was confirmed). */
  changes: ProductChanges
}

/** One field's result: the change to make, and whether it corrects a value the catalog already had. */
interface FieldResult {
  changes: ProductChanges
  corrects: boolean
}

const NONE: FieldResult = { changes: {}, corrects: false }

function sameWeight(saved: number, found: number): boolean {
  return Math.abs(saved - found) <= Math.max(WEIGHT_TOLERANCE_GRAMS, saved * WEIGHT_TOLERANCE_RATIO)
}

/** The found weight when the catalog has none or a different one; undefined when nothing to change. */
function newWeight(saved: number | null | undefined, found: number | undefined): number | undefined {
  if (found === undefined) return undefined
  return saved == null || !sameWeight(saved, found) ? found : undefined
}

function weightResult(product: CatalogSnapshot, found: ProductChanges): FieldResult {
  if (product.variants.length > 0) return NONE
  const weightGrams = newWeight(product.weightGrams, found.weightGrams)
  return weightGrams === undefined ? NONE : { changes: { weightGrams }, corrects: product.weightGrams != null }
}

/** Each catalog size takes the weight found for the size of the same name. Sizes the catalog doesn't list are left out. */
function sizesResult(product: CatalogSnapshot, found: ProductChanges): FieldResult {
  const foundSizes = found.variants ?? []
  let changed = false
  let corrects = false
  const variants: VariantInput[] = product.variants.map((size) => {
    const match = foundSizes.find((f) => f.label.trim().toLowerCase() === size.label.trim().toLowerCase())
    const weightGrams = newWeight(size.weightGrams, match?.weightGrams)
    if (weightGrams !== undefined) {
      changed = true
      corrects ||= size.weightGrams != null
    }
    const kept = weightGrams ?? size.weightGrams ?? undefined
    return { id: String(size._id), label: size.label, ...(kept === undefined ? {} : { weightGrams: kept }) }
  })
  return changed ? { changes: { variants }, corrects } : NONE
}

function volumeResult(product: CatalogSnapshot, { volumeL }: ProductChanges): FieldResult {
  if (volumeL === undefined || !VOLUME_CATEGORIES.has(product.category)) return NONE
  if (product.volumeL != null && Math.abs(product.volumeL - volumeL) <= VOLUME_TOLERANCE_LITERS) return NONE
  return { changes: { volumeL }, corrects: product.volumeL != null }
}

function sidednessResult(product: CatalogSnapshot, { sidedness }: ProductChanges): FieldResult {
  if (sidedness === undefined || product.category !== 'food-storage' || product.sidedness === sidedness) return NONE
  return { changes: { sidedness }, corrects: product.sidedness != null }
}

/** Only filled in — a link the catalog already has is never swapped for another. */
function linkResult(product: CatalogSnapshot, { link }: ProductChanges): FieldResult {
  return link && !product.link ? { changes: { link }, corrects: false } : NONE
}

/** What the check means for the product. A low-confidence check (not sure it found the same product) changes nothing. */
export function compareWithCatalog(product: CatalogSnapshot, found: ProductChanges, confident: boolean): CheckOutcome {
  if (!confident || Object.keys(found).length === 0) return { verdict: 'unconfirmed', changes: {} }
  const results = [weightResult, sizesResult, volumeResult, sidednessResult, linkResult].map((compare) => compare(product, found))
  return {
    verdict: results.some((r) => r.corrects) ? 'differs' : 'matches',
    changes: Object.assign({}, ...results.map((r) => r.changes)),
  }
}
