// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GearItem } from '../../lib/gear'
import type { GearCategory } from '../../types'
import { CARD_SORTERS, categoryCounts, filterCloset, groupByCategory, totalGrams } from './closet.helpers'

let nextId = 0
function item(name: string, category: GearCategory, weightGrams: number | null, extra: Partial<GearItem> = {}): GearItem {
  nextId += 1
  return {
    _id: `i${nextId}`, productId: null, variantId: null, overrides: {}, color: null, notes: null, purchaseDate: null,
    defaultUse: 'carried', retired: false, createdAt: `2026-11-0${nextId}T00:00:00.000Z`, product: null,
    resolved: { name, brand: 'Brand', category, weightGrams, catalogWeightGrams: weightGrams, modified: false },
    ...extra,
  }
}

const pack = item('Exos 58', 'pack', 1250)
const tent = item('X-Mid 2', 'shelter', 1050, { resolved: { name: 'X-Mid 2', brand: 'Durston', category: 'shelter', weightGrams: 1050, catalogWeightGrams: 1130, modified: true } })
const quilt = item('Revelation 20', 'sleep', 640, { color: 'Navy' })
const pad = item('NeoAir XLite', 'sleep', 370)
const shoes = item('Lone Peak 8', 'footwear', 600, { defaultUse: 'worn' })
const oldTent = item('Lunar Solo', 'shelter', 740, { retired: true })
const all = [pack, tent, quilt, pad, shoes, oldTent]

describe('filterCloset', () => {
  it('hides retired gear unless asked for it', () => {
    expect(filterCloset(all, '', 'all')).not.toContain(oldTent)
    expect(filterCloset(all, '', 'retired')).toEqual([oldTent])
  })

  it('applies the Show filter and every search word', () => {
    expect(filterCloset(all, '', 'modified')).toEqual([tent])
    expect(filterCloset(all, '', 'worn')).toEqual([shoes])
    expect(filterCloset(all, 'durston mid', 'all')).toEqual([tent])
    expect(filterCloset(all, 'navy', 'all')).toEqual([quilt])
  })
})

describe('groupByCategory', () => {
  const visible = filterCloset(all, '', 'all')

  it('lists non-empty categories in display order, each sorted, with totals', () => {
    const groups = groupByCategory(visible, 'all', CARD_SORTERS.heaviest)
    expect(groups.map((g) => g.category)).toEqual(['pack', 'shelter', 'sleep', 'footwear'])
    expect(groups[2]).toMatchObject({ totalGrams: 1010 })
    expect(groups[2].items.map((i) => i.resolved.name)).toEqual(['Revelation 20', 'NeoAir XLite'])
    expect(groupByCategory(visible, 'all', CARD_SORTERS.name)[2].items.map((i) => i.resolved.name)).toEqual(['NeoAir XLite', 'Revelation 20'])
  })

  it('narrows to the chosen category, and is empty when it has nothing', () => {
    expect(groupByCategory(visible, 'sleep', CARD_SORTERS.heaviest).map((g) => g.category)).toEqual(['sleep'])
    expect(groupByCategory(visible, 'kitchen', CARD_SORTERS.heaviest)).toEqual([])
  })
})

describe('totals and counts', () => {
  it('sums known weights and counts per owned category', () => {
    expect(totalGrams([pack, item('Mystery', 'other', null)])).toBe(1250)
    expect(categoryCounts(filterCloset(all, '', 'all'))).toEqual([
      { category: 'pack', count: 1 }, { category: 'shelter', count: 1 }, { category: 'sleep', count: 2 }, { category: 'footwear', count: 1 },
    ])
  })
})
