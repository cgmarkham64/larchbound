// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GearItem } from '../../lib/gear'
import { editedOverrides, isSameProduct, mineToInput, prefillToValues, textToGrams, toNewProduct } from './gearForms.helpers'
import { EMPTY_MINE, newProductSchema } from './gearForms.schema'

describe('gear form values', () => {
  it('turns a blank weight into "use the catalog\'s" and a typed one into grams', () => {
    expect(textToGrams('  ', 'imperial')).toBeUndefined()
    expect(textToGrams('500', 'metric')).toBe(500)
    expect(textToGrams('16', 'imperial')).toBeCloseTo(453.6, 1)
  })

  it('clears blank optional fields and keeps the rest', () => {
    expect(mineToInput({ ...EMPTY_MINE, color: ' Gray ', weight: '900', defaultUse: 'worn' }, 'metric')).toEqual({
      overrides: { weightGrams: 900 }, color: 'Gray', notes: null, purchaseDate: null, defaultUse: 'worn',
    })
  })

  it('pre-fills from AI output, picking the size when there is only one', () => {
    const values = prefillToValues({ brand: 'BearVault', name: 'BV450', category: 'food-storage', variants: [{ label: 'One size', weightGrams: 940 }], sidedness: 'hard' }, 'bv450', 'metric')
    expect(values).toMatchObject({ brand: 'BearVault', productName: 'BV450', sidedness: 'hard', variant: 'One size', sizes: [{ label: 'One size', weight: '940' }] })
  })

  it('falls back to the search text as the name when there is no pre-fill', () => {
    expect(prefillToValues({}, ' mariposa 60 ', 'imperial')).toMatchObject({ productName: 'mariposa 60', brand: '', category: 'other', sizes: [] })
  })

  it('builds the catalog product, with a single weight only when there are no sizes', () => {
    const base = prefillToValues({ brand: 'Durston', name: 'X-Mid 2', category: 'shelter' }, '', 'metric')
    expect(toNewProduct({ ...base, catalogWeight: '1130', sidedness: 'hard' }, 'metric')).toEqual({
      brand: 'Durston', name: 'X-Mid 2', category: 'shelter', variants: [], weightGrams: 1130, volumeL: undefined,
    })
    const sized = toNewProduct({ ...base, catalogWeight: '1', sizes: [{ label: 'Solid', weight: '1130' }] }, 'metric')
    expect(sized.weightGrams).toBeUndefined()
    expect(sized.variants).toEqual([{ label: 'Solid', weightGrams: 1130 }])
  })

  it('needs a size picked when the product has sizes, and unique size names', () => {
    const base = { ...prefillToValues({ brand: 'Osprey', name: 'Exos 58', category: 'pack' }, '', 'metric') }
    const sizes = [{ label: 'S/M', weight: '' }, { label: 'L/XL', weight: '' }]
    expect(newProductSchema.safeParse({ ...base, sizes }).success).toBe(false)
    expect(newProductSchema.safeParse({ ...base, sizes, variant: 'L/XL' }).success).toBe(true)
    expect(newProductSchema.safeParse({ ...base, sizes: [...sizes, { label: 'l/xl', weight: '' }], variant: 'S/M' }).success).toBe(false)
  })

  it('rejects text over the server limits, saying how long it is', () => {
    const base = { ...prefillToValues({ brand: 'Osprey', name: 'Exos 58', category: 'pack' }, '', 'metric') }
    const result = newProductSchema.safeParse({ ...base, link: `https://osprey.com/${'a'.repeat(500)}` })
    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['link'], message: 'Too long — 500 characters at most (this is 519)' })])
    expect(newProductSchema.safeParse({ ...base, notes: 'x'.repeat(2001) }).success).toBe(false)
    expect(newProductSchema.safeParse({ ...base, volumeL: '151' }).success).toBe(false)
  })
})

describe('editing an owned item', () => {
  const item = (overrides: GearItem['overrides']): GearItem => ({
    _id: 'i1', productId: 'p1', variantId: null, overrides, color: null, notes: null, purchaseDate: null,
    defaultUse: 'carried', retired: false, createdAt: '', product: null,
    resolved: { name: 'X-Mid 2', brand: 'Durston', category: 'shelter', weightGrams: 1050, catalogWeightGrams: 1130, modified: true },
  })

  it('keeps the saved weight unless the person changed it, so saves never drift it', () => {
    // 1050 g shows as "37.0" oz; sending that back would store 1048.9 g.
    expect(editedOverrides(item({ weightGrams: 1050 }), { weightGrams: 1048.95 }, false)).toEqual({ weightGrams: 1050 })
    expect(editedOverrides(item({ weightGrams: 1050 }), { weightGrams: 1000 }, true)).toEqual({ weightGrams: 1000 })
    expect(editedOverrides(item({ weightGrams: 1050 }), {}, true)).toEqual({})
  })

  it('keeps a homemade item\'s name and category, taking typed ones over them', () => {
    expect(editedOverrides(item({ name: 'Kit', category: 'first-aid' }), {}, false)).toEqual({ name: 'Kit', category: 'first-aid' })
    expect(editedOverrides(item({ name: 'Kit', category: 'first-aid' }), { name: 'Med kit' }, false)).toEqual({ name: 'Med kit', category: 'first-aid' })
  })

  it('treats a non-number weight as blank, and spots exact catalog matches', () => {
    expect(textToGrams('1,2', 'metric')).toBeUndefined()
    expect(isSameProduct({ brand: 'Gossamer Gear', name: 'Mariposa 60' }, { brand: 'gossamergear', name: 'mariposa-60' })).toBe(true)
    expect(isSameProduct({ brand: 'Gossamer Gear', name: 'Mariposa' }, { brand: 'Gossamer Gear', name: 'Mariposa 60' })).toBe(false)
  })
})
