import { describe, expect, it } from 'vitest'
import {
  parseAdminProductEdit, parseProductChanges, parseProductFields, salvageProductChanges,
} from '../../src/utils/gearProductInput'

const pack = { name: ' Mariposa 60 ', brand: 'Gossamer Gear', category: 'pack' }

describe('parseProductFields', () => {
  it('trims text, defaults variants and drops unknown keys', () => {
    expect(parseProductFields({ ...pack, status: 'verified', createdBySub: 'x' }))
      .toEqual({ name: 'Mariposa 60', brand: 'Gossamer Gear', category: 'pack', variants: [] })
  })

  it.each([
    [{ ...pack, category: 'nutrition' }, /category must be one of/],
    [{ ...pack, name: '  ' }, 'name is required'],
    [{ brand: 'Osprey', category: 'pack' }, 'name, brand and category are required'],
    [{ ...pack, link: 'javascript:alert(1)' }, 'link must be an http(s) URL'],
    [{ ...pack, weightGrams: -1 }, /weightGrams must be a number/],
    [{ ...pack, variants: [{ label: 'M' }, { label: 'm' }] }, 'Variant labels must be unique'],
    [{ ...pack, variants: [{ label: 'M', id: 'nope' }] }, 'Variant 0 has an invalid id'],
    [{ ...pack, variants: [{ label: 'M', id: '64b000000000000000000001' }, { label: 'L', id: '64b000000000000000000001' }] }, 'Variant ids must be unique'],
  ])('400s %o', (body, message) => {
    expect(() => parseProductFields(body)).toThrow(message)
  })
})

describe('parseProductChanges', () => {
  it('keeps only the fields given, and needs at least one', () => {
    expect(parseProductChanges({ weightGrams: 900 })).toEqual({ weightGrams: 900 })
    expect(() => parseProductChanges({ status: 'verified' })).toThrow('No changes given')
  })
})

describe('parseAdminProductEdit', () => {
  it('takes a status alone, changes alone, or both', () => {
    expect(parseAdminProductEdit({ status: 'verified' })).toEqual({ changes: {}, status: 'verified' })
    expect(parseAdminProductEdit({ changes: { volumeL: 60 } })).toEqual({ changes: { volumeL: 60 } })
    expect(() => parseAdminProductEdit({ status: 'gone' })).toThrow('status must be unverified or verified')
    expect(() => parseAdminProductEdit({})).toThrow('No changes given')
  })
})

describe('salvageProductChanges', () => {
  it('keeps the good fields of messy AI output and drops the rest', () => {
    expect(salvageProductChanges({
      ...pack, category: 'backpacks', link: 'not a url', weightGrams: '900g', volumeL: 60, confidence: 'high',
    })).toEqual({ name: 'Mariposa 60', brand: 'Gossamer Gear', volumeL: 60 })
  })
})
