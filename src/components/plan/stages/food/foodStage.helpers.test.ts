// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  blankMeals, computeRowWarnings, daysOnTarget, deepCopyItems, estimateDayKcalTarget, isLegacy,
  itemsInDayRange, migrateMealEntry, parseTarget, rowKcalAndOz, slotPreview, warningTooltip,
} from './foodStage.helpers'
import type { MealItem } from '../../types'
import type { MealRow, RowTargets } from './foodStage.types'

function item(name: string, overrides: Partial<MealItem> = {}): MealItem {
  return { id: name, name, kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, weightOz: 0, ...overrides }
}

function row(n: number, items: Partial<MealRow['items']> = {}): MealRow {
  return { n, items: { breakfast: [], lunch: [], dinner: [], snacks: [], ...items } }
}

const NO_TARGETS: RowTargets = { calories: '', protein: '', fat: '', carbs: '' }

describe('slotPreview', () => {
  const line = (name: string, qty = 1) => ({ name, qty })

  it.each([
    ['no items', [], { lines: [], overflow: 0 }],
    ['one named item', [item('Oatmeal')], { lines: [line('Oatmeal')], overflow: 0 }],
    ['a blank name', [item('  ')], { lines: [line('Unnamed item')], overflow: 0 }],
    ['qty above one', [item('Snickers', { qty: 2 })], { lines: [line('Snickers', 2)], overflow: 0 }],
    ['exactly the cap', [item('A'), item('B'), item('C')], { lines: [line('A'), line('B'), line('C')], overflow: 0 }],
    ['past the cap', [item('A'), item('B'), item('C'), item('D'), item('E')], { lines: [line('A'), line('B'), line('C')], overflow: 2 }],
  ])('%s', (_label, items, expected) => {
    expect(slotPreview(items)).toEqual(expected)
  })
})

describe('legacy meals', () => {
  const legacy = { n: 2, breakfast: 'Granola', lunch: '—', dinner: '', snacks: 'Bars', kcal: 2800 }

  it('recognises a free-text meal day', () => {
    expect(isLegacy(legacy)).toBe(true)
    expect(isLegacy(row(1))).toBe(false)
    expect(isLegacy(null)).toBe(false)
  })

  it('turns each filled slot into one zero-macro item and drops blanks', () => {
    const migrated = migrateMealEntry(legacy)
    expect(migrated.n).toBe(2)
    expect(migrated.items.breakfast).toEqual([expect.objectContaining({ name: 'Granola', kcal: 0, weightOz: 0 })])
    expect(migrated.items.lunch).toEqual([])
    expect(migrated.items.dinner).toEqual([])
    expect(migrated.items.snacks.map((i) => i.name)).toEqual(['Bars'])
  })
})

describe('estimateDayKcalTarget', () => {
  it('adds 100 kcal per mile and 150 per 1,000 ft to the 2,600 base', () => {
    expect(estimateDayKcalTarget(10, 3000)).toBe(4050)
  })

  it('adds 15% on a hard day, rounded to the nearest 50', () => {
    expect(estimateDayKcalTarget(10, 3000, true)).toBe(4650)
  })

  it('uses a custom base when given', () => {
    expect(estimateDayKcalTarget(10, 3000, false, 2000)).toBe(3450)
  })

  it('rounds to the nearest 50', () => {
    expect(estimateDayKcalTarget(0.3, 0)).toBe(2650)
    expect(estimateDayKcalTarget(0.2, 0)).toBe(2600)
  })
})

describe('blankMeals', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('needs both dates', () => {
    expect(blankMeals(undefined, '2026-08-14')).toEqual([])
    expect(blankMeals('2026-08-10')).toEqual([])
  })

  it('makes one empty row per day, inclusive of both ends', () => {
    const meals = blankMeals('2026-08-10', '2026-08-14')
    expect(meals.map((m) => m.n)).toEqual([1, 2, 3, 4, 5])
    expect(meals[0]).toEqual(row(1))
  })

  it('makes one row for a single-day trip', () => {
    expect(blankMeals('2026-08-10', '2026-08-10')).toHaveLength(1)
  })

  it('makes no rows when the end is before the start', () => {
    expect(blankMeals('2026-08-14', '2026-08-10')).toEqual([])
  })

  // Pinned to a US zone: CI runs in UTC, which has no DST change to cross (2026-03-08 here).
  it('counts days correctly across a daylight-saving change', () => {
    vi.stubEnv('TZ', 'America/Los_Angeles')
    expect(blankMeals('2026-03-07T00:00', '2026-03-09T00:00')).toHaveLength(3)
  })
})

describe('deepCopyItems', () => {
  it('copies every slot with fresh ids and no shared objects', () => {
    const original = row(1, { breakfast: [item('Oatmeal', { kcal: 300 })], snacks: [item('Bar')] }).items
    const copy = deepCopyItems(original)
    expect(copy.breakfast[0]).toEqual({ ...original.breakfast[0], id: expect.any(String) })
    expect(copy.breakfast[0].id).not.toBe(original.breakfast[0].id)
    expect(copy.breakfast[0]).not.toBe(original.breakfast[0])
    expect(copy.lunch).toEqual([])
  })
})

describe('parseTarget', () => {
  it.each([
    ['3000', 3000], ['3,000', 3000], ['120 g', 120], ['', 0], ['lots', 0],
  ])('%j → %d', (input, expected) => {
    expect(parseTarget(input)).toBe(expected)
  })
})

describe('computeRowWarnings', () => {
  const targets: RowTargets = { calories: '3,000', protein: '120', fat: '', carbs: '' }

  it('has nothing to say about an empty day', () => {
    expect(computeRowWarnings(row(1), targets)).toEqual([])
  })

  it('stays quiet within 10% of target', () => {
    const day = row(1, { dinner: [item('Ramen', { kcal: 3200, proteinG: 110 })] })
    expect(computeRowWarnings(day, targets)).toEqual([])
  })

  it('flags fields more than 10% over or under, counting qty', () => {
    const day = row(1, { dinner: [item('Ramen', { kcal: 1000, proteinG: 20, qty: 4 })] })
    expect(computeRowWarnings(day, targets)).toEqual([
      { field: 'kcal', pct: expect.closeTo(0.333, 3), actual: 4000, target: 3000 },
      { field: 'protein', pct: expect.closeTo(-0.333, 3), actual: 80, target: 120 },
    ])
  })

  it('skips fields with no target, and fields the items have no data for', () => {
    const day = row(1, { dinner: [item('Ramen', { kcal: 1000, fatG: 90 })] })
    expect(computeRowWarnings(day, targets).map((w) => w.field)).toEqual(['kcal'])
    expect(computeRowWarnings(day, NO_TARGETS)).toEqual([])
  })
})

describe('warningTooltip', () => {
  it('describes each warning with its unit', () => {
    expect(warningTooltip([
      { field: 'kcal', pct: 0.334, actual: 4000, target: 3000 },
      { field: 'protein', pct: -0.25, actual: 90, target: 120 },
    ])).toBe('kcal over 33% (4000 vs 3000 target) · protein under 25% (90g vs 120g target)')
  })
})

describe('rowKcalAndOz', () => {
  it('sums kcal and weight, counting qty', () => {
    const items = [item('Oatmeal', { kcal: 300, weightOz: 3, qty: 2 }), item('Bar', { kcal: 250, weightOz: 2 })]
    expect(rowKcalAndOz(items)).toEqual({ kcal: 850, oz: 8 })
  })
})

describe('itemsInDayRange', () => {
  it('collects every slot of the days in range, inclusive', () => {
    const meals = [
      row(1, { breakfast: [item('a')] }),
      row(2, { lunch: [item('b')], snacks: [item('c')] }),
      row(3, { dinner: [item('d')] }),
      row(4, { dinner: [item('e')] }),
    ]
    expect(itemsInDayRange(meals, 2, 3).map((i) => i.name)).toEqual(['b', 'c', 'd'])
  })
})

describe('daysOnTarget', () => {
  const targets: RowTargets = { ...NO_TARGETS, calories: '3,000', protein: '100' }
  const bar = (kcal: number, proteinG: number) => ({ breakfast: [item('Bar', { kcal, proteinG })] })

  it('counts days within 10% of each target that is set, skipping unset ones', () => {
    expect(daysOnTarget([row(1, bar(3000, 95)), row(2, bar(2500, 120))], targets)).toEqual({
      calories: { met: 1, total: 2 },
      protein:  { met: 1, total: 2 },
    })
  })

  it('does not count a day with no food as met', () => {
    expect(daysOnTarget([row(1)], targets).calories).toEqual({ met: 0, total: 1 })
  })
})
