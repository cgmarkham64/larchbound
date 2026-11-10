// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { groupItemsFrom } from './planGear'

describe('groupItemsFrom', () => {
  it('reads the group list, dropping bad items one by one', () => {
    const items = groupItemsFrom({ groupItems: [
      { id: 'a', name: 'Stove', category: 'kitchen', weightGrams: 200, qty: 1, carriedBySub: 'x' },
      { name: 'No id' },
      { id: 'b', name: 'Mystery', category: 'nutrition', weightGrams: -5 },
    ] })
    expect(items).toEqual([
      { id: 'a', name: 'Stove', category: 'kitchen', weightGrams: 200, qty: 1, carriedBySub: 'x' },
      { id: 'b', name: 'Mystery', category: 'other', weightGrams: null, qty: 1, carriedBySub: null },
    ])
  })

  it('reads a plan saved before the rebuild, or none at all, as no group gear', () => {
    expect(groupItemsFrom({ categories: [], unlockChecklist: [{ text: 'Shelter packed', done: true }] })).toEqual([])
    expect(groupItemsFrom(undefined)).toEqual([])
  })
})
