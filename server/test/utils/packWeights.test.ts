import { describe, expect, it } from 'vitest'
import { foodWeightGrams } from '../../src/utils/foodWeight'
import { groupGramsByCarrier, packTotals } from '../../src/utils/packTotals'

describe('packTotals', () => {
  it('splits by use, multiplies by qty, and skips items left home or unweighed', () => {
    expect(packTotals([
      { weightGrams: 400, qty: 2, use: 'carried' },
      { weightGrams: 300, use: 'worn' },
      { weightGrams: 100, qty: 3, use: 'consumable' },
      { weightGrams: 1000, use: 'carried', leftHome: true },
      { weightGrams: null, use: 'carried' },
    ])).toEqual({ baseGrams: 800, wornGrams: 300, consumableGrams: 300 })
  })
})

describe('groupGramsByCarrier', () => {
  it('adds up each carrier’s items and ignores unassigned or malformed ones', () => {
    const totals = groupGramsByCarrier({ groupItems: [
      { carriedBySub: 'a', weightGrams: 200, qty: 2 },
      { carriedBySub: 'a', weightGrams: 50 },
      { carriedBySub: null, weightGrams: 999 },
      'junk',
    ] })
    expect([...totals]).toEqual([['a', 450]])
  })

  it('reads a pre-rebuild gear slice as no group gear', () => {
    expect(groupGramsByCarrier({ selectedCanId: 'bv500' }).size).toBe(0)
    expect(groupGramsByCarrier(undefined).size).toBe(0)
  })
})

describe('foodWeightGrams', () => {
  it('sums every meal item’s ounces times qty, in grams', () => {
    const food = { meals: [
      { n: 1, items: { breakfast: [{ weightOz: 2, qty: 2 }], lunch: [], dinner: [{ weightOz: 6 }], snacks: [] } },
      { n: 2, items: { breakfast: [{ weightOz: 10 }], lunch: 'junk', dinner: [{ weightOz: -4 }], snacks: [] } },
    ] }
    expect(foodWeightGrams(food)).toBe(567) // 20 oz
  })

  it('counts a null qty as one, like the Food stage, and a zero qty as none', () => {
    const meals = (qty: unknown) => ({ meals: [{ n: 1, items: { breakfast: [{ weightOz: 10, qty }] } }] })
    expect(foodWeightGrams(meals(null))).toBe(283)
    expect(foodWeightGrams(meals(0))).toBe(0)
  })

  it('reads legacy rows by their own weightOz, and anything malformed as zero', () => {
    expect(foodWeightGrams({ meals: [{ n: 1, weightOz: 10 }] })).toBe(283)
    expect(foodWeightGrams(null)).toBe(0)
    expect(foodWeightGrams({ meals: 'none' })).toBe(0)
  })
})
