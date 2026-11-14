import { describe, expect, it } from 'vitest'
import type { GearProduct } from '../../lib/gear'
import { productChanges, productToValues } from './productEdit.helpers'

const PRODUCT: GearProduct = {
  _id: 'p1', brand: 'Gossamer Gear', name: 'Mariposa 60', category: 'pack', link: null, weightGrams: null,
  variants: [{ _id: 'v1', label: 'Small', weightGrams: 918 }, { _id: 'v2', label: 'Medium', weightGrams: 938 }],
  sidedness: null, volumeL: 60, status: 'unverified',
}

const before = productToValues(PRODUCT, 'imperial')

describe('productChanges', () => {
  it('is empty when nothing was touched, despite the rounded weight boxes', () => {
    expect(productChanges(PRODUCT, before, { ...before, note: 'Looks right' }, 'imperial')).toEqual({})
  })

  it('sends only the edited fields, trimmed', () => {
    expect(productChanges(PRODUCT, before, { ...before, productName: ' Mariposa 60 (2024) ', link: 'https://gossamergear.com' }, 'imperial'))
      .toEqual({ name: 'Mariposa 60 (2024)', link: 'https://gossamergear.com' })
  })

  it('sends every size with its id, keeping saved grams for weights left alone', () => {
    const sizes = [{ ...before.sizes[0], label: 'S' }, before.sizes[1], { label: 'Large', weight: '' }]
    expect(productChanges(PRODUCT, before, { ...before, sizes }, 'imperial').variants).toEqual([
      { id: 'v1', label: 'S', weightGrams: 918 }, { id: 'v2', label: 'Medium', weightGrams: 938 }, { label: 'Large' },
    ])
  })

  it('converts a changed size weight from the person’s unit', () => {
    const sizes = [{ ...before.sizes[0], weight: '32' }, before.sizes[1]]
    expect(productChanges(PRODUCT, before, { ...before, sizes }, 'metric').variants?.[0].weightGrams).toBe(32)
  })

  it('never clears a field that was blanked', () => {
    expect(productChanges(PRODUCT, before, { ...before, volumeL: '' }, 'imperial')).toEqual({})
  })

  it('keeps a size’s weight when its box is cleared, even alongside another size edit', () => {
    const sizes = [{ ...before.sizes[0], weight: '' }, { ...before.sizes[1], label: 'M' }]
    expect(productChanges(PRODUCT, before, { ...before, sizes }, 'imperial').variants).toEqual([
      { id: 'v1', label: 'Small', weightGrams: 918 }, { id: 'v2', label: 'M', weightGrams: 938 },
    ])
  })
})
