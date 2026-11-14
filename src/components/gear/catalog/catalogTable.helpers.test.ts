import { describe, expect, it } from 'vitest'
import type { CatalogProduct } from '../../../lib/gearReview'
import { catalogComparator, catalogWeightText, filterCatalog, nextCatalogSort } from './catalogTable.helpers'

const product = (fields: Partial<CatalogProduct>): CatalogProduct => ({
  _id: fields.name ?? 'p', brand: 'Brand', name: 'Name', category: 'pack', link: null, weightGrams: null, variants: [],
  sidedness: null, volumeL: null, status: 'unverified', source: 'user', createdAt: '2026-11-01T00:00:00Z', owners: 0, addedBy: null, aiCheck: null,
  ...fields,
})

const mariposa = product({ brand: 'Gossamer Gear', name: 'Mariposa 60', variants: [{ _id: 'v1', label: 'S', weightGrams: 938 }, { _id: 'v2', label: 'M', weightGrams: 918 }], owners: 3 })
const exos = product({ brand: 'Osprey', name: 'Exos 58', weightGrams: 1100, status: 'verified', owners: 1 })
const tent = product({ brand: 'Big Agnes', name: 'Copper Spur', category: 'shelter' })
const names = (list: CatalogProduct[]) => list.map((p) => p.name)

describe('filterCatalog', () => {
  it('matches every word against brand and name, plus the status and category picked', () => {
    const all = [mariposa, exos, tent]
    const none = new Map()
    expect(names(filterCatalog(all, { query: 'gossamer 60', status: 'all', category: 'all' }, none))).toEqual(['Mariposa 60'])
    expect(names(filterCatalog(all, { query: '', status: 'unverified', category: 'pack' }, none))).toEqual(['Mariposa 60'])
    expect(names(filterCatalog(all, { query: '', status: 'all', category: 'shelter' }, none))).toEqual(['Copper Spur'])
  })

  it('counts a verified product with a suggestion waiting as needing review', () => {
    const suggested = new Map([[exos._id, []]])
    expect(names(filterCatalog([mariposa, exos], { query: '', status: 'review', category: 'all' }, suggested))).toEqual(['Mariposa 60', 'Exos 58'])
    expect(names(filterCatalog([mariposa, exos], { query: '', status: 'verified', category: 'all' }, suggested))).toEqual(['Exos 58'])
  })
})

describe('catalog sorting', () => {
  it('sorts weight by the lightest size, blanks last either way', () => {
    expect(names([tent, exos, mariposa].sort(catalogComparator({ column: 'weight', dir: 'desc' })))).toEqual(['Exos 58', 'Mariposa 60', 'Copper Spur'])
    expect(names([tent, exos, mariposa].sort(catalogComparator({ column: 'weight', dir: 'asc' })))).toEqual(['Mariposa 60', 'Exos 58', 'Copper Spur'])
  })

  it('starts numbers biggest first and text A→Z', () => {
    expect(nextCatalogSort({ column: 'brand', dir: 'asc' }, 'owners')).toEqual({ column: 'owners', dir: 'desc' })
    expect(nextCatalogSort({ column: 'owners', dir: 'desc' }, 'name')).toEqual({ column: 'name', dir: 'asc' })
  })
})

describe('catalogWeightText', () => {
  it('shows one weight, or the range across sizes', () => {
    expect(catalogWeightText(exos, 'metric')).toBe('1,100 g')
    expect(catalogWeightText(mariposa, 'metric')).toBe('918–938 g')
    expect(catalogWeightText(tent, 'metric')).toBe('—')
  })
})
