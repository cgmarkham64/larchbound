import { describe, expect, it } from 'vitest'
import type { GearProduct } from '../../../lib/gear'
import { changeGroups, pickChanges, sourceLabel } from './aiCheck.helpers'

const PACK: GearProduct = {
  _id: 'p1', brand: 'Gossamer Gear', name: 'Mariposa 60', category: 'pack', link: null, weightGrams: null,
  variants: [{ _id: 'v1', label: 'Small', weightGrams: 918 }, { _id: 'v2', label: 'Medium', weightGrams: 938 }],
  sidedness: null, volumeL: null, status: 'unverified',
}
const CHANGES = {
  link: 'https://gossamergear.com/mariposa',
  variants: [{ id: 'v1', label: 'Small', weightGrams: 860 }, { id: 'v2', label: 'Medium', weightGrams: 938 }],
}

describe('changeGroups', () => {
  it('groups lines by field in form order, telling fill-ins from corrections', () => {
    expect(changeGroups(PACK, CHANGES, 'metric')).toEqual([
      { key: 'variants', fillsIn: false, lines: [{ field: 'Size', from: 'Small 918 g', to: 'Small 860 g' }] },
      { key: 'link', fillsIn: true, lines: [{ field: 'Link', from: '—', to: 'https://gossamergear.com/mariposa', added: true }] },
    ])
  })
})

describe('pickChanges', () => {
  it('keeps only the ticked fields', () => {
    expect(pickChanges(CHANGES, new Set(['link']))).toEqual({ link: 'https://gossamergear.com/mariposa' })
    expect(pickChanges(CHANGES, new Set())).toEqual({})
  })
})

describe('sourceLabel', () => {
  it('names the page as well as its title, so two pages from one site differ', () => {
    expect(sourceLabel({ url: 'https://www.durstongear.com/products/x-mid-2-solid', title: 'Durston' })).toBe('Durston — durstongear.com/products/x-mid-2-solid')
    expect(sourceLabel({ url: 'https://example.com/', title: '' })).toBe('example.com')
  })
})
