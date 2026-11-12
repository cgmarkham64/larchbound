// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GearItem } from '../../../../lib/gear'
import type { MemberTotals, PackedItem } from '../../../../lib/planGear'
import type { GearCategory } from '../../../../types'
import { BALANCE_THRESHOLD_GRAMS, carriedGrams, groupGramsFor, packImbalance, packTotals, packedFromCloset, pickableCloset } from './gearStage.helpers'

function packed(overrides: Partial<PackedItem> = {}): PackedItem {
  return {
    gearItemId: 'g', name: 'Tarp', category: 'shelter', weightGrams: 400, qty: 1, use: 'carried',
    addedForTrip: false, leftHome: false, ...overrides,
  }
}

function closetItem(id: string, name: string, overrides: Partial<GearItem> = {}, category: GearCategory = 'shelter'): GearItem {
  return {
    _id: id, productId: null, variantId: null, overrides: {}, color: null, notes: null, purchaseDate: null,
    defaultUse: 'carried', retired: false, createdAt: '', product: null,
    resolved: { name, brand: null, category, weightGrams: 300, catalogWeightGrams: 300, modified: false },
    ...overrides,
  }
}

function member(sub: string, baseGrams: number, overrides: Partial<MemberTotals> = {}): MemberTotals {
  return { sub, name: sub, role: 'edit', hasPack: true, baseGrams, wornGrams: 0, consumableGrams: 0, groupGrams: 0, foodGrams: 0, waterGrams: 0, ...overrides }
}

describe('packTotals', () => {
  it('splits by use, multiplies by qty, and skips what stays home or has no weight', () => {
    expect(packTotals([
      packed({ qty: 2 }),
      packed({ use: 'worn', weightGrams: 300 }),
      packed({ use: 'consumable', weightGrams: 100, qty: 3 }),
      packed({ weightGrams: 1000, leftHome: true }),
      packed({ weightGrams: null }),
    ])).toEqual({ baseGrams: 800, wornGrams: 300, consumableGrams: 300 })
  })
})

describe('groupGramsFor', () => {
  it("adds up one carrier's group gear", () => {
    const items = [
      { id: '1', name: 'Tent', category: 'shelter' as const, weightGrams: 1100, qty: 1, carriedBySub: 'a' },
      { id: '2', name: 'Stakes', category: 'shelter' as const, weightGrams: 10, qty: 8, carriedBySub: 'a' },
      { id: '3', name: 'Stove', category: 'kitchen' as const, weightGrams: 200, qty: 1, carriedBySub: 'b' },
    ]
    expect(groupGramsFor(items, 'a')).toBe(1180)
    expect(groupGramsFor(items, undefined)).toBe(0)
  })
})

describe('packImbalance', () => {
  it('names the heaviest and lightest carried packs once they differ by the threshold', () => {
    const imbalance = packImbalance([member('a', 5000, { foodGrams: 2000 }), member('b', 4000), member('c', 6000)])
    expect(imbalance).toMatchObject({ heavier: { sub: 'a' }, lighter: { sub: 'b' }, diffGrams: 3000 })
    expect(carriedGrams(member('w', 1000, { wornGrams: 900 }))).toBe(1000)
    expect(carriedGrams(member('d', 1000, { waterGrams: 2500 }))).toBe(3500)
  })

  it('stays quiet under the threshold, or when fewer than two people have packed', () => {
    expect(packImbalance([member('a', 5000), member('b', 5000 - BALANCE_THRESHOLD_GRAMS + 1)])).toBeNull()
    expect(packImbalance([member('a', 9000), member('b', 0, { hasPack: false })])).toBeNull()
  })
})

describe('packedFromCloset', () => {
  it('copies the resolved name and weight, marked as added for this trip', () => {
    const item = closetItem('c1', 'BV500', { defaultUse: 'carried' }, 'food-storage')
    expect(packedFromCloset(item)).toMatchObject({
      gearItemId: 'c1', name: 'BV500', category: 'food-storage', weightGrams: 300, qty: 1, addedForTrip: true, leftHome: false,
    })
  })
})

describe('pickableCloset', () => {
  it('drops retired and already-picked items, and matches every word of the filter', () => {
    const closet = [closetItem('1', 'Durston X-Mid'), closetItem('2', 'Durston Kakwa'), closetItem('3', 'Old tarp', { retired: true })]
    expect(pickableCloset(closet, new Set(['2']), '').map((i) => i._id)).toEqual(['1'])
    expect(pickableCloset(closet, new Set(), 'durston kak').map((i) => i._id)).toEqual(['2'])
  })
})
