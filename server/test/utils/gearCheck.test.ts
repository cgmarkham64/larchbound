import { describe, expect, it } from 'vitest'
import { checkAfterEdit, compareWithCatalog, type CatalogSnapshot } from '../../src/utils/gearCheck'

const TENT: CatalogSnapshot = { category: 'shelter', weightGrams: 1050, variants: [] }
const PACK: CatalogSnapshot = {
  category: 'pack', link: 'https://gossamergear.com/mariposa', volumeL: 60,
  variants: [{ _id: 'v1', label: 'Small', weightGrams: 918 }, { _id: 'v2', label: 'Medium', weightGrams: null }],
}

describe('compareWithCatalog', () => {
  it('matches when the maker agrees, within rounding', () => {
    expect(compareWithCatalog(TENT, { weightGrams: 1053 }, true)).toEqual({ verdict: 'matches', changes: {} })
  })

  it('corrects a weight that differs, and fills in a missing link without calling it a difference', () => {
    expect(compareWithCatalog(TENT, { weightGrams: 1020, link: 'https://durstongear.com/x-mid-2' }, true)).toEqual({
      verdict: 'differs', changes: { weightGrams: 1020, link: 'https://durstongear.com/x-mid-2' },
    })
    expect(compareWithCatalog(TENT, { weightGrams: 1050, link: 'https://durstongear.com/x-mid-2' }, true)).toEqual({
      verdict: 'matches', changes: { link: 'https://durstongear.com/x-mid-2' },
    })
  })

  it('matches sizes by name, keeps their ids, fills a blank size and ignores sizes the catalog lacks', () => {
    const found = { variants: [{ label: 'small', weightGrams: 920 }, { label: 'Medium', weightGrams: 938 }, { label: 'Large', weightGrams: 960 }] }
    expect(compareWithCatalog(PACK, found, true)).toEqual({
      verdict: 'matches',
      changes: { variants: [{ id: 'v1', label: 'Small', weightGrams: 918 }, { id: 'v2', label: 'Medium', weightGrams: 938 }] },
    })
  })

  it('never replaces a link the catalog has, and only checks volume and type where they apply', () => {
    expect(compareWithCatalog(PACK, { link: 'https://shop.example/mariposa', volumeL: 60.5 }, true).changes).toEqual({})
    expect(compareWithCatalog(TENT, { volumeL: 30, sidedness: 'hard' }, true).changes).toEqual({})
    expect(compareWithCatalog({ category: 'food-storage', variants: [], sidedness: 'soft' }, { sidedness: 'hard' }, true))
      .toEqual({ verdict: 'differs', changes: { sidedness: 'hard' } })
  })

  it('only calls it a match when a spec was actually compared, though a link is still filled in', () => {
    expect(compareWithCatalog(PACK, { link: 'https://gossamergear.com/other' }, true)).toEqual({ verdict: 'unconfirmed', changes: {} })
    expect(compareWithCatalog(TENT, { link: 'https://durstongear.com/x-mid-2' }, true)).toEqual({
      verdict: 'filled', changes: { link: 'https://durstongear.com/x-mid-2' },
    })
    expect(compareWithCatalog(PACK, { volumeL: 60.4 }, true)).toEqual({ verdict: 'matches', changes: {} })
  })

  it('calls a check that only found blanks to fill "filled", not a match', () => {
    const blank: CatalogSnapshot = { category: 'water', variants: [{ _id: 'v1', label: '1L', weightGrams: null }] }
    expect(compareWithCatalog(blank, { variants: [{ label: '1L', weightGrams: 30 }], volumeL: 1 }, true)).toEqual({
      verdict: 'filled', changes: { variants: [{ id: 'v1', label: '1L', weightGrams: 30 }], volumeL: 1 },
    })
  })

  it('tells water bottles apart by a relative volume tolerance', () => {
    const bottle: CatalogSnapshot = { category: 'water', variants: [], volumeL: 1 }
    expect(compareWithCatalog(bottle, { volumeL: 0.5 }, true)).toEqual({ verdict: 'differs', changes: { volumeL: 0.5 } })
    expect(compareWithCatalog(bottle, { volumeL: 1.04 }, true)).toEqual({ verdict: 'matches', changes: {} })
  })

  it('changes nothing when the check isn’t sure it found this product, or found nothing', () => {
    expect(compareWithCatalog(TENT, { weightGrams: 900 }, false)).toEqual({ verdict: 'unconfirmed', changes: {} })
    expect(compareWithCatalog(TENT, {}, true)).toEqual({ verdict: 'unconfirmed', changes: {} })
  })
})

describe('checkAfterEdit', () => {
  const check = { verdict: 'differs', changes: { weightGrams: 975, link: 'https://durstongear.com/x-mid-2' } }

  it('drops the suggestions for the edited fields and keeps the rest', () => {
    expect(checkAfterEdit(check, ['link'])).toEqual({ verdict: 'differs', changes: { weightGrams: 975 } })
  })

  it('is gone once nothing is left, or after a rename', () => {
    expect(checkAfterEdit(check, ['link', 'weightGrams'])).toBeUndefined()
    expect(checkAfterEdit(check, ['name'])).toBeUndefined()
  })
})
