// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GearItem } from '../../lib/gear'
import { nextTableSort, tableComparator } from './closetTable.helpers'
import { cardStatus, tableStatus } from './gearStatus'

let nextId = 0
function item(name: string, weightGrams: number | null, extra: Partial<GearItem> = {}): GearItem {
  nextId += 1
  return {
    _id: `i${nextId}`, productId: null, variantId: null, overrides: {}, color: null, notes: null, purchaseDate: null,
    defaultUse: 'carried', retired: false, createdAt: '2026-11-01T00:00:00.000Z', product: null,
    resolved: { name, brand: '', category: 'sleep', weightGrams, catalogWeightGrams: weightGrams, modified: false },
    ...extra,
  }
}

const quilt = item('Revelation 20', 640, { color: 'Navy' })
const pad = item('NeoAir XLite', 370)
const pillow = item('Aeros', null, { color: 'grey' })
const names = (items: GearItem[]) => items.map((i) => i.resolved.name)

describe('tableComparator', () => {
  const noLoadouts = new Map<string, number>()

  it('sorts either way, blanks last both ways', () => {
    const items = [pad, pillow, quilt]
    expect(names([...items].sort(tableComparator({ column: 'weight', dir: 'desc' }, noLoadouts)))).toEqual(['Revelation 20', 'NeoAir XLite', 'Aeros'])
    expect(names([...items].sort(tableComparator({ column: 'weight', dir: 'asc' }, noLoadouts)))).toEqual(['NeoAir XLite', 'Revelation 20', 'Aeros'])
    expect(names([...items].sort(tableComparator({ column: 'color', dir: 'asc' }, noLoadouts)))).toEqual(['Aeros', 'Revelation 20', 'NeoAir XLite'])
  })

  it('sorts by loadout count', () => {
    const counts = new Map([[pad._id, 3], [quilt._id, 1]])
    expect(names([quilt, pillow, pad].sort(tableComparator({ column: 'loadouts', dir: 'desc' }, counts)))).toEqual(['NeoAir XLite', 'Revelation 20', 'Aeros'])
  })
})

describe('nextTableSort', () => {
  it('flips the sorted column; a new column starts in its natural direction', () => {
    expect(nextTableSort({ column: 'weight', dir: 'desc' }, 'weight')).toEqual({ column: 'weight', dir: 'asc' })
    expect(nextTableSort({ column: 'weight', dir: 'desc' }, 'name')).toEqual({ column: 'name', dir: 'asc' })
    expect(nextTableSort({ column: 'name', dir: 'asc' }, 'loadouts')).toEqual({ column: 'loadouts', dir: 'desc' })
  })
})

describe('item status', () => {
  it("leaves facts the table's own columns show to the card", () => {
    const shoes = item('Lone Peak 8', 600, { defaultUse: 'worn' })
    expect(cardStatus(shoes, 0)).toBe('worn')
    expect(tableStatus(shoes)).toBe('homemade')
    expect(cardStatus(pad, 2)).toBe('homemade')
  })
})
