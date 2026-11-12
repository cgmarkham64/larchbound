import type { GearItem } from '../../../../lib/gear'
import type { GroupItem, MemberTotals, PackedItem } from '../../../../lib/planGear'
import type { GearUse, Trip } from '../../../../types'

/** Below this difference between the heaviest and lightest pack, there's nothing worth suggesting. */
export const BALANCE_THRESHOLD_GRAMS = 1000

export interface PackTotals {
  baseGrams: number
  wornGrams: number
  consumableGrams: number
}

const TOTAL_FOR_USE: Record<GearUse, keyof PackTotals> = {
  carried: 'baseGrams',
  worn: 'wornGrams',
  consumable: 'consumableGrams',
}

export const lineGrams = (item: Pick<PackedItem, 'weightGrams' | 'qty'>) => (item.weightGrams ?? 0) * item.qty

/** Base (carried), worn and consumable weight — the same split the server's party totals use. Left-home items don't count. */
export function packTotals(items: PackedItem[]): PackTotals {
  const totals: PackTotals = { baseGrams: 0, wornGrams: 0, consumableGrams: 0 }
  for (const item of items) {
    if (!item.leftHome) totals[TOTAL_FOR_USE[item.use]] += lineGrams(item)
  }
  return totals
}

export const groupGramsFor = (groupItems: GroupItem[], sub: string | undefined) =>
  groupItems.filter((i) => sub && i.carriedBySub === sub).reduce((sum, i) => sum + lineGrams(i), 0)

/** What's on their back: everything but what they wear, with the most water they'll carry. */
export const carriedGrams = (m: Pick<MemberTotals, 'baseGrams' | 'groupGrams' | 'foodGrams' | 'consumableGrams' | 'waterGrams'>) =>
  m.baseGrams + m.groupGrams + m.foodGrams + m.consumableGrams + m.waterGrams

export interface Imbalance {
  heavier: MemberTotals
  lighter: MemberTotals
  diffGrams: number
}

/** The heaviest and lightest packs among people who've packed, when they're far enough apart to mention. */
export function packImbalance(members: MemberTotals[]): Imbalance | null {
  const packed = members.filter((m) => m.hasPack)
  if (packed.length < 2) return null
  const sorted = [...packed].sort((a, b) => carriedGrams(b) - carriedGrams(a))
  const heavier = sorted[0]
  const lighter = sorted[sorted.length - 1]
  if (!heavier || !lighter) return null
  const diffGrams = carriedGrams(heavier) - carriedGrams(lighter)
  return diffGrams >= BALANCE_THRESHOLD_GRAMS ? { heavier, lighter, diffGrams } : null
}

export interface Carrier {
  sub: string
  /** "You" for the signed-in person. */
  name: string
}

const OWNER_FALLBACK_NAME = 'Owner'
export const YOU = 'You'

/** Everyone on the trip, owner first, as the carrier choices. */
export function carriersOf(trip: Pick<Trip, 'ownerSub' | 'ownerName' | 'sharedWith'>, me: string | undefined): Carrier[] {
  const people = [
    ...(trip.ownerSub ? [{ sub: trip.ownerSub, name: trip.ownerName ?? OWNER_FALLBACK_NAME }] : []),
    ...(trip.sharedWith ?? []).map(({ sub, name }) => ({ sub, name })),
  ]
  return people.map((p) => (p.sub === me ? { ...p, name: YOU } : p))
}

/** A closet item as it'll look once packed, shown before the save comes back. */
export function packedFromCloset(item: GearItem): PackedItem {
  const { name, brand, category, weightGrams } = item.resolved
  return {
    gearItemId: item._id, name, brand: brand ?? undefined, category,
    sidedness: item.product?.sidedness ?? undefined,
    weightGrams, qty: 1, use: item.defaultUse, addedForTrip: true, leftHome: false,
  }
}

/** A group item copied from someone's closet; they carry it to start with. */
export function groupItemFromCloset(item: GearItem, carrierSub: string | null): GroupItem {
  const { name, category, weightGrams } = item.resolved
  return {
    id: crypto.randomUUID(), name, category, weightGrams, qty: 1, carriedBySub: carrierSub,
    sidedness: item.product?.sidedness ?? undefined, gearItemId: item._id,
  }
}

/** A packed item moved into the group gear, carried by whoever shared it to start with. */
export function groupItemFromPacked(item: PackedItem, carrierSub: string | null): GroupItem {
  const { gearItemId, name, category, sidedness, weightGrams, qty } = item
  return { id: crypto.randomUUID(), name, category, sidedness, weightGrams, qty, carriedBySub: carrierSub, gearItemId }
}

/** Closet items that aren't retired and aren't already in `excluded`, matching every word of `filter`. */
export function pickableCloset(closet: GearItem[], excluded: Set<string>, filter: string): GearItem[] {
  const words = filter.toLowerCase().split(/\s+/).filter(Boolean)
  return closet
    .filter((item) => !item.retired && !excluded.has(item._id))
    .filter((item) => words.every((w) => `${item.resolved.name} ${item.resolved.brand ?? ''}`.toLowerCase().includes(w)))
}
