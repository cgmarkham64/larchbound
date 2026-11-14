import { needsReview, type CatalogProduct, type ProductStatus } from '../../../lib/gearReview'
import { fmtItemWeight, toDisplayItemWeight, type UnitSystem } from '../../../lib/units'
import type { GearCategory } from '../../../types'
import { GEAR_CATEGORY_LABELS } from '../gear.constants'
import { nextSort, sortComparator, type ColumnMeta, type SortValue, type TableSort } from '../tableSort'

export const CATALOG_COLUMNS = ['name', 'brand', 'category', 'weight', 'status', 'owners', 'addedBy', 'added'] as const

export type CatalogColumn = (typeof CATALOG_COLUMNS)[number]
export type CatalogSort = TableSort<CatalogColumn>

// Who and when matter least, so they're the first to go on a narrower screen.
const WIDE_ONLY = 'hidden xl:table-cell'

// Fixed widths (Name takes what's left), so columns don't shift as filters change which rows show.
export const CATALOG_COLUMN_META: Record<CatalogColumn, ColumnMeta> = {
  name: { label: 'Name', cls: '' },
  brand: { label: 'Brand', cls: 'w-36' },
  category: { label: 'Category', cls: 'w-32' },
  weight: { label: 'Weight', cls: 'w-36 text-right' },
  status: { label: 'Status', cls: 'w-28' },
  owners: { label: 'Owners', cls: 'w-20 text-right' },
  addedBy: { label: 'Added by', cls: `${WIDE_ONLY} w-28` },
  added: { label: 'Added', cls: `${WIDE_ONLY} w-20` },
}

export const STATUS_TONES: Record<ProductStatus, string> = { verified: 'text-pine', unverified: 'text-amber' }

export const DEFAULT_CATALOG_SORT: CatalogSort = { column: 'brand', dir: 'asc' }

// Numbers biggest first, and the newest additions first.
const NUMERIC_COLUMNS: ReadonlySet<CatalogColumn> = new Set(['weight', 'owners', 'added'])

/** Its lightest and heaviest weight: its one weight, or across the sizes that have one. Null when nothing's weighed. */
function weightRange(product: CatalogProduct): { min: number; max: number } | null {
  if (product.variants.length === 0) return product.weightGrams == null ? null : { min: product.weightGrams, max: product.weightGrams }
  const weights = product.variants.flatMap((v) => (v.weightGrams == null ? [] : [v.weightGrams]))
  return weights.length ? { min: Math.min(...weights), max: Math.max(...weights) } : null
}

/** One weight, or the range across its sizes: "918–938 g". */
export function catalogWeightText(product: CatalogProduct, sys: UnitSystem): string {
  const range = weightRange(product)
  if (!range) return fmtItemWeight(null, sys)
  const { min, max } = range
  return min === max ? fmtItemWeight(min, sys) : `${toDisplayItemWeight(min, sys)}–${fmtItemWeight(max, sys)}`
}

function sortValue(product: CatalogProduct, column: CatalogColumn): SortValue {
  switch (column) {
    case 'name': return product.name
    case 'brand': return product.brand
    case 'category': return GEAR_CATEGORY_LABELS[product.category]
    // Sorted by the lightest size.
    case 'weight': return weightRange(product)?.min ?? null
    case 'status': return product.status
    case 'owners': return product.owners
    case 'addedBy': return product.addedBy
    case 'added': return product.createdAt || null
  }
}

export const catalogComparator = (sort: CatalogSort) => sortComparator(sort, sortValue)

export const nextCatalogSort = (current: CatalogSort, column: CatalogColumn) => nextSort(current, column, NUMERIC_COLUMNS)

export const ALL = 'all'
/** The status filter for anything an admin should look at: unverified, or a suggestion waiting. */
export const NEEDS_REVIEW = 'review'

export type StatusFilter = typeof ALL | typeof NEEDS_REVIEW | ProductStatus

export interface CatalogFilter {
  query: string
  status: StatusFilter
  category: typeof ALL | GearCategory
}

function matchesStatus(product: CatalogProduct, status: StatusFilter, suggested: ReadonlyMap<string, unknown>): boolean {
  if (status === ALL) return true
  return status === NEEDS_REVIEW ? needsReview(product, suggested) : product.status === status
}

/** Every word of the query in its brand or name, and the status / category picked. `suggested` is keyed by product id. */
export function filterCatalog(products: CatalogProduct[], { query, status, category }: CatalogFilter, suggested: ReadonlyMap<string, unknown>): CatalogProduct[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return products.filter((p) => {
    const text = `${p.brand} ${p.name}`.toLowerCase()
    return matchesStatus(p, status, suggested)
      && (category === ALL || p.category === category)
      && words.every((word) => text.includes(word))
  })
}
