import type { GearCategory, Sidedness } from './gearConstants'
import type { ProductChanges, VariantInput } from './gearProductInput'

// Compares what an AI check found on the maker's page with a catalog product, and turns it into
// the changes an admin can apply: corrections where the catalog disagrees, and fill-ins where it
// has nothing. Brand, name and category are what the check searched by, so they're never changed.

/** matches: a spec the catalog had agrees. filled: nothing to compare, but blanks found. */
export const CHECK_VERDICTS = ['matches', 'differs', 'filled', 'unconfirmed'] as const
export type CheckVerdict = (typeof CHECK_VERDICTS)[number]

// Listed weights round, and makers re-weigh between runs, so a few grams either way is the same weight.
const WEIGHT_TOLERANCE_GRAMS = 5
const WEIGHT_TOLERANCE_RATIO = 0.02
// Relative, like weights — a fixed litre would call a 0.5 L bottle a 1 L one.
const VOLUME_TOLERANCE_RATIO = 0.05
const VOLUME_TOLERANCE_MIN_LITERS = 0.1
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

/** One field's result: the change to make, whether it corrects a value the catalog had, and whether a value the catalog had was compared. */
interface FieldResult {
  changes: ProductChanges
  corrects: boolean
  compared: boolean
}

const NONE: FieldResult = { changes: {}, corrects: false, compared: false }
/** The catalog had the value, and the maker's spec agrees. */
const AGREES: FieldResult = { changes: {}, corrects: false, compared: true }

function sameVolume(saved: number, found: number): boolean {
  return Math.abs(saved - found) <= Math.max(VOLUME_TOLERANCE_MIN_LITERS, saved * VOLUME_TOLERANCE_RATIO)
}

function sameWeight(saved: number, found: number): boolean {
  return Math.abs(saved - found) <= Math.max(WEIGHT_TOLERANCE_GRAMS, saved * WEIGHT_TOLERANCE_RATIO)
}

/** The found weight when the catalog has none or a different one; undefined when nothing to change. */
function newWeight(saved: number | null | undefined, found: number | undefined): number | undefined {
  if (found === undefined) return undefined
  return saved == null || !sameWeight(saved, found) ? found : undefined
}

function weightResult(product: CatalogSnapshot, found: ProductChanges): FieldResult {
  if (product.variants.length > 0 || found.weightGrams === undefined) return NONE
  const weightGrams = newWeight(product.weightGrams, found.weightGrams)
  if (weightGrams === undefined) return AGREES
  const had = product.weightGrams != null
  return { changes: { weightGrams }, corrects: had, compared: had }
}

/** Each catalog size takes the weight found for the size of the same name. Sizes the catalog doesn't list are left out. */
function sizesResult(product: CatalogSnapshot, found: ProductChanges): FieldResult {
  const foundSizes = found.variants ?? []
  let changed = false
  let corrects = false
  let compared = false
  const variants: VariantInput[] = product.variants.map((size) => {
    const match = foundSizes.find((f) => f.label.trim().toLowerCase() === size.label.trim().toLowerCase())
    compared ||= match?.weightGrams !== undefined && size.weightGrams != null
    const weightGrams = newWeight(size.weightGrams, match?.weightGrams)
    if (weightGrams !== undefined) {
      changed = true
      corrects ||= size.weightGrams != null
    }
    const kept = weightGrams ?? size.weightGrams ?? undefined
    return { id: String(size._id), label: size.label, ...(kept === undefined ? {} : { weightGrams: kept }) }
  })
  return changed ? { changes: { variants }, corrects, compared } : { ...NONE, compared }
}

function volumeResult(product: CatalogSnapshot, { volumeL }: ProductChanges): FieldResult {
  if (volumeL === undefined || !VOLUME_CATEGORIES.has(product.category)) return NONE
  const had = product.volumeL != null
  if (product.volumeL != null && sameVolume(product.volumeL, volumeL)) return AGREES
  return { changes: { volumeL }, corrects: had, compared: had }
}

function sidednessResult(product: CatalogSnapshot, { sidedness }: ProductChanges): FieldResult {
  if (sidedness === undefined || product.category !== 'food-storage') return NONE
  if (product.sidedness === sidedness) return AGREES
  const had = product.sidedness != null
  return { changes: { sidedness }, corrects: had, compared: had }
}

/** Only filled in — a link the catalog already has is never swapped for another. */
function linkResult(product: CatalogSnapshot, { link }: ProductChanges): FieldResult {
  return link && !product.link ? { changes: { link }, corrects: false, compared: false } : NONE
}

function verdictOf(results: FieldResult[]): CheckVerdict {
  if (results.some((r) => r.corrects)) return 'differs'
  if (results.some((r) => r.compared)) return 'matches'
  return results.some((r) => Object.keys(r.changes).length > 0) ? 'filled' : 'unconfirmed'
}

/**
 * What the check means for the product. It only "matches" when a spec the catalog had agrees;
 * one that only found blanks to fill is "filled", and one that found nothing usable "unconfirmed".
 * A low-confidence check (not sure it found the same product) changes nothing.
 */
export function compareWithCatalog(product: CatalogSnapshot, found: ProductChanges, confident: boolean): CheckOutcome {
  if (!confident) return { verdict: 'unconfirmed', changes: {} }
  const results = [weightResult, sizesResult, volumeResult, sidednessResult, linkResult].map((compare) => compare(product, found))
  return { verdict: verdictOf(results), changes: Object.assign({}, ...results.map((r) => r.changes)) }
}

// A rename or new category makes the check about a different lookup, so nothing in it survives.
const IDENTITY_FIELDS: ReadonlySet<string> = new Set(['brand', 'name', 'category'])

/**
 * A saved check after an edit: its suggestions for the edited fields are dropped — applied, or
 * overruled by hand — and the rest kept, since those fields are unchanged. Gone once none are left.
 */
export function checkAfterEdit<T extends { changes: ProductChanges }>(check: T, editedKeys: string[]): T | undefined {
  if (editedKeys.some((key) => IDENTITY_FIELDS.has(key))) return undefined
  const changes = Object.fromEntries(Object.entries(check.changes).filter(([key]) => !editedKeys.includes(key)))
  return Object.keys(changes).length > 0 ? { ...check, changes } : undefined
}
