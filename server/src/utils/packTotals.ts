import { isPlainObject } from './isPlainObject'
import { WATER_GRAMS_PER_LITER, type GearUse } from './gearConstants'

export interface PackTotals {
  baseGrams: number
  wornGrams: number
  consumableGrams: number
}

interface WeighedItem {
  weightGrams?: number | null
  qty?: number | null
  use: GearUse
  leftHome?: boolean | null
}

const TOTAL_FOR_USE: Record<GearUse, keyof PackTotals> = {
  carried: 'baseGrams',
  worn: 'wornGrams',
  consumable: 'consumableGrams',
}

function lineWeight(weightGrams: unknown, qty: unknown): number {
  const weight = typeof weightGrams === 'number' && weightGrams > 0 ? weightGrams : 0
  const count = typeof qty === 'number' && qty > 0 ? qty : 1
  return weight * count
}

/** A pack's base (carried), worn and consumable weight. Items left home don't count. */
export function packTotals(items: WeighedItem[]): PackTotals {
  const totals: PackTotals = { baseGrams: 0, wornGrams: 0, consumableGrams: 0 }
  for (const item of items) {
    if (!item.leftHome) totals[TOTAL_FOR_USE[item.use]] += lineWeight(item.weightGrams, item.qty)
  }
  return totals
}

/** The weight of the water someone carries at most. */
export const waterGrams = (liters: number) => liters * WATER_GRAMS_PER_LITER

/**
 * Group gear weight per carrier, from a trip's stored `planStages.gear`. Read
 * loosely: a trip saved before the rebuild may hold anything there.
 */
export function groupGramsByCarrier(sharedGear: unknown): Map<string, number> {
  const byCarrier = new Map<string, number>()
  const items = isPlainObject(sharedGear) && Array.isArray(sharedGear.groupItems) ? sharedGear.groupItems : []
  for (const item of items) {
    if (!isPlainObject(item) || typeof item.carriedBySub !== 'string') continue
    const grams = lineWeight(item.weightGrams, item.qty)
    byCarrier.set(item.carriedBySub, (byCarrier.get(item.carriedBySub) ?? 0) + grams)
  }
  return byCarrier
}
