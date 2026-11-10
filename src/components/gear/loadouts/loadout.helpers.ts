import { GEAR_CATEGORIES, type GearCategory } from '../../../types'
import type { GearItem } from '../../../lib/gear'
import type { Loadout, LoadoutEntry } from '../../../lib/loadouts'

/** One loadout entry joined with its closet item. */
export interface LoadoutLine {
  entry: LoadoutEntry
  item: GearItem
}

const categoryOrder = (category: GearCategory) => GEAR_CATEGORIES.indexOf(category)

/** The closet keyed by item id — build once per render and share it. */
export function closetById(closet: GearItem[]): Map<string, GearItem> {
  return new Map(closet.map((item) => [item._id, item]))
}

/** Entries whose item is still in the closet, in closet category order, heaviest first within each. */
export function loadoutLines(loadout: Loadout, byId: Map<string, GearItem>): LoadoutLine[] {
  return loadout.items
    .flatMap((entry) => {
      const item = byId.get(entry.gearItemId)
      return item ? [{ entry, item }] : []
    })
    .sort((a, b) =>
      categoryOrder(a.item.resolved.category) - categoryOrder(b.item.resolved.category)
      || (b.item.resolved.weightGrams ?? 0) - (a.item.resolved.weightGrams ?? 0))
}

export const lineGrams = ({ entry, item }: LoadoutLine) => (item.resolved.weightGrams ?? 0) * entry.qty

export interface LoadoutTotals {
  /** Carried gear — the number hikers compare. */
  base: number
  worn: number
  consumable: number
  items: number
}

export function loadoutTotals(lines: LoadoutLine[]): LoadoutTotals {
  const sum = (use: LoadoutEntry['use']) => lines.filter((l) => l.entry.use === use).reduce((total, l) => total + lineGrams(l), 0)
  return { base: sum('carried'), worn: sum('worn'), consumable: sum('consumable'), items: lines.reduce((n, l) => n + l.entry.qty, 0) }
}

// Base weight broken into a few groups — sixteen categories would be too many colors to tell apart.
export const WEIGHT_GROUPS = [
  { id: 'big-three', label: 'Pack, shelter, sleep', swatch: 'bg-amber', categories: ['pack', 'shelter', 'sleep'] },
  { id: 'food-storage', label: 'Food storage', swatch: 'bg-sky', categories: ['food-storage'] },
  { id: 'clothing', label: 'Clothing & footwear', swatch: 'bg-pine', categories: ['clothing', 'footwear', 'traction'] },
  { id: 'kitchen', label: 'Kitchen & water', swatch: 'bg-text-mid', categories: ['kitchen', 'water'] },
  { id: 'rest', label: 'Everything else', swatch: 'bg-border-mid', categories: ['poles', 'navigation', 'electronics', 'first-aid', 'hygiene', 'tools', 'other'] },
] as const satisfies ReadonlyArray<{ id: string; label: string; swatch: string; categories: readonly GearCategory[] }>

export type WeightGroup = (typeof WEIGHT_GROUPS)[number]

/** Carried weight per group, leaving out empty groups. */
export function baseWeightByGroup(lines: LoadoutLine[]): Array<{ group: WeightGroup; grams: number }> {
  const carried = lines.filter((l) => l.entry.use === 'carried')
  return WEIGHT_GROUPS
    .map((group) => ({
      group,
      grams: carried
        .filter((l) => (group.categories as readonly GearCategory[]).includes(l.item.resolved.category))
        .reduce((total, l) => total + lineGrams(l), 0),
    }))
    .filter(({ grams }) => grams > 0)
}

/** How a closet item first goes into a loadout: one of it, used the way it usually is. */
export function entryFor(item: GearItem): LoadoutEntry {
  return { gearItemId: item._id, qty: 1, use: item.defaultUse }
}

/** How many loadouts each closet item is in. */
export function loadoutCounts(loadouts: Loadout[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const loadout of loadouts) {
    for (const entry of loadout.items) counts.set(entry.gearItemId, (counts.get(entry.gearItemId) ?? 0) + 1)
  }
  return counts
}
