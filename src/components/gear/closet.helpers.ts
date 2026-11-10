import { GEAR_CATEGORIES, type GearCategory } from '../../types'
import type { GearItem } from '../../lib/gear'
import { ALL_CATEGORIES, type CategoryFilter, type ShowFilter, type SortOrder } from './gear.constants'

const SHOW_TESTS: Record<ShowFilter, (item: GearItem) => boolean> = {
  all: (item) => !item.retired,
  modified: (item) => !item.retired && item.resolved.modified,
  worn: (item) => !item.retired && item.defaultUse === 'worn',
  consumable: (item) => !item.retired && item.defaultUse === 'consumable',
  unverified: (item) => !item.retired && item.product?.status === 'unverified',
  retired: (item) => item.retired,
}

export type ItemComparator = (a: GearItem, b: GearItem) => number

/** The Sort dropdown's orders, for the card view. */
export const CARD_SORTERS: Record<SortOrder, ItemComparator> = {
  heaviest: (a, b) => (b.resolved.weightGrams ?? 0) - (a.resolved.weightGrams ?? 0),
  name: (a, b) => a.resolved.name.localeCompare(b.resolved.name),
  recent: (a, b) => b.createdAt.localeCompare(a.createdAt),
}

function searchText(item: GearItem): string {
  return [item.resolved.name, item.resolved.brand, item.color, item.notes].filter(Boolean).join(' ').toLowerCase()
}

/** The size the item is, when its product comes in sizes. */
export function itemVariantLabel(item: GearItem): string | null {
  return item.product?.variants.find((v) => v._id === item.variantId)?.label ?? null
}

/** Brand · size · color — whichever the item has. */
export function itemSubtitle(item: GearItem): string {
  return [item.resolved.brand, itemVariantLabel(item), item.color].filter(Boolean).join(' · ')
}

/** Items matching the "Show" filter and every word of the search box. */
export function filterCloset(items: GearItem[], search: string, show: ShowFilter): GearItem[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  return items.filter((item) => SHOW_TESTS[show](item) && words.every((word) => searchText(item).includes(word)))
}

export function totalGrams(items: GearItem[]): number {
  return items.reduce((sum, item) => sum + (item.resolved.weightGrams ?? 0), 0)
}

export interface CategoryGroup {
  category: GearCategory
  items: GearItem[]
  totalGrams: number
}

/** Non-empty categories in display order — just the chosen one when a chip is picked — each sorted. */
export function groupByCategory(items: GearItem[], selected: CategoryFilter, compare: ItemComparator): CategoryGroup[] {
  return GEAR_CATEGORIES
    .filter((category) => selected === ALL_CATEGORIES || category === selected)
    .map((category) => {
      const inCategory = items.filter((item) => item.resolved.category === category).sort(compare)
      return { category, items: inCategory, totalGrams: totalGrams(inCategory) }
    })
    .filter((group) => group.items.length > 0)
}

/** Item count per category, for the chips — only categories that have something. */
export function categoryCounts(items: GearItem[]): Array<{ category: GearCategory; count: number }> {
  return GEAR_CATEGORIES
    .map((category) => ({ category, count: items.filter((item) => item.resolved.category === category).length }))
    .filter((entry) => entry.count > 0)
}
