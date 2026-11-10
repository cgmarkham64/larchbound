// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GearItem } from '../../../lib/gear'
import type { Loadout } from '../../../lib/loadouts'
import type { GearCategory, GearUse } from '../../../types'
import { baseWeightByGroup, closetById as byId, entryFor, loadoutCounts, loadoutLines as linesFor, loadoutTotals } from './loadout.helpers'

const loadoutLines = (l: Loadout, items: GearItem[]) => linesFor(l, byId(items))

function item(id: string, category: GearCategory, weightGrams: number | null, defaultUse: GearUse = 'carried'): GearItem {
  return {
    _id: id, productId: null, variantId: null, overrides: {}, color: null, notes: null, purchaseDate: null,
    defaultUse, retired: false, createdAt: '', product: null,
    resolved: { name: id, brand: null, category, weightGrams, catalogWeightGrams: weightGrams, modified: false },
  }
}

const closet = [
  item('quilt', 'sleep', 640),
  item('pack', 'pack', 1250),
  item('bottle', 'water', 36),
  item('shoes', 'footwear', 600, 'worn'),
  item('fuel', 'kitchen', 230, 'consumable'),
  item('can', 'food-storage', 940),
]

function loadout(items: Loadout['items']): Loadout {
  return { _id: 'l1', name: 'Summer', description: null, isDefault: true, items, createdAt: '' }
}

const summer = loadout([
  { gearItemId: 'quilt', qty: 1, use: 'carried' },
  { gearItemId: 'bottle', qty: 2, use: 'carried' },
  { gearItemId: 'shoes', qty: 1, use: 'worn' },
  { gearItemId: 'fuel', qty: 1, use: 'consumable' },
  { gearItemId: 'pack', qty: 1, use: 'carried' },
  { gearItemId: 'deleted', qty: 1, use: 'carried' },
])

describe('loadoutLines', () => {
  it('joins entries with the closet in category order, skipping items that are gone', () => {
    // Category order: pack, sleep, kitchen, water, footwear.
    expect(loadoutLines(summer, closet).map((l) => l.item._id)).toEqual(['pack', 'quilt', 'fuel', 'bottle', 'shoes'])
  })
})

describe('loadoutTotals', () => {
  it('splits weight by how each entry is used, counting quantity', () => {
    expect(loadoutTotals(loadoutLines(summer, closet))).toEqual({ base: 1250 + 640 + 72, worn: 600, consumable: 230, items: 6 })
  })
})

describe('baseWeightByGroup', () => {
  it('groups carried weight and leaves out empty groups', () => {
    expect(baseWeightByGroup(loadoutLines(summer, closet)).map(({ group, grams }) => [group.id, grams])).toEqual([
      ['big-three', 1890], ['kitchen', 72],
    ])
  })
})

describe('entryFor and loadoutCounts', () => {
  it('starts an entry as one of the item, used its usual way', () => {
    expect(entryFor(closet[3])).toEqual({ gearItemId: 'shoes', qty: 1, use: 'worn' })
  })

  it('counts the loadouts each item is in', () => {
    const counts = loadoutCounts([summer, loadout([{ gearItemId: 'quilt', qty: 1, use: 'carried' }])])
    expect(counts.get('quilt')).toBe(2)
    expect(counts.get('pack')).toBe(1)
    expect(counts.get('can')).toBeUndefined()
  })
})
