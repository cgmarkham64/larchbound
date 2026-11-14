import { describe, expect, it } from 'vitest'
import type { GearProduct } from '../../../lib/gear'
import { describeChanges } from './suggestion.helpers'

const PRODUCT: GearProduct = {
  _id: 'p1', brand: 'Gossamer Gear', name: 'Mariposa 60', category: 'pack', link: null, weightGrams: null,
  variants: [{ _id: 'v1', label: 'Small', weightGrams: 918 }],
  sidedness: null, volumeL: null, status: 'verified',
}

describe('describeChanges', () => {
  it('lists each changed field with its current and suggested value', () => {
    expect(describeChanges(PRODUCT, { name: 'Mariposa 60 (2024)', category: 'shelter', volumeL: 60 }, 'metric')).toEqual([
      { field: 'Name', from: 'Mariposa 60', to: 'Mariposa 60 (2024)' },
      { field: 'Category', from: 'Pack', to: 'Shelter' },
      { field: 'Volume', from: '—', to: '60 L', added: true },
    ])
  })

  it('lists only the sizes that change, are added or are removed', () => {
    const product = { ...PRODUCT, variants: [...PRODUCT.variants, { _id: 'v2', label: 'Medium', weightGrams: 938 }, { _id: 'v3', label: 'Tall', weightGrams: 960 }] }
    const changes = { variants: [{ id: 'v1', label: 'Small', weightGrams: 900 }, { label: 'Medium', weightGrams: 938 }, { label: 'Large', weightGrams: 990 }] }
    expect(describeChanges(product, changes, 'metric')).toEqual([
      { field: 'Size', from: 'Small 918 g', to: 'Small 900 g' },
      { field: 'Size', from: 'New size', to: 'Large 990 g', added: true },
      { field: 'Size', from: 'Tall 960 g', to: 'Removed' },
    ])
  })

  it('still describes a suggestion whose product is gone', () => {
    expect(describeChanges(null, { brand: 'Osprey' }, 'metric')).toEqual([{ field: 'Brand', from: '—', to: 'Osprey', added: true }])
  })
})
