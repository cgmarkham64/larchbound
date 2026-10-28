import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
import { fetchMyFood, storedFoodSchema } from './planFood'

const ITEM = { id: 'i1', name: 'Oatmeal', kcal: 300, proteinG: 10, fatG: 6, carbsG: 54, weightOz: 3 }
const EMPTY_SLOTS = { breakfast: [], lunch: [], dinner: [], snacks: [] }

function day(n: number, breakfast: unknown[] = [ITEM]) {
  return { n, items: { ...EMPTY_SLOTS, breakfast } }
}

function without(obj: object, key: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...obj }
  delete copy[key]
  return copy
}

function stop(id: string, status = 'shipped') {
  return { id, name: 'Stehekin PO', resupplyDay: '3', shipBy: '2026-07-01', daysInBox: '4', holdAddress: 'General Delivery', status }
}

const parse = (food: unknown) => storedFoodSchema.parse(food)

describe('storedFoodSchema — current shape', () => {
  it('passes a well-formed food blob through unchanged', () => {
    const food = {
      meals: [day(1), day(2)],
      mealsLocked: true,
      resupplyStops: [stop('s1')],
      targets: { calories: '3000', protein: '120', fat: '100', carbs: '400' },
    }
    expect(parse(food)).toEqual(food)
  })

  it('accepts an empty object — every field is optional', () => {
    expect(parse({})).toEqual({})
  })
})

describe('storedFoodSchema — legacy shapes', () => {
  it('accepts meals saved as one free-text string per slot', () => {
    const legacy = { n: 1, breakfast: 'Granola', lunch: 'Tortilla', dinner: 'Ramen', snacks: 'Bars', kcal: 2800 }
    expect(parse({ meals: [legacy] }).meals).toEqual([{ ...legacy, weightOz: undefined }])
  })

  it('keeps the single-stop resupply fields from before multi-stop', () => {
    const food = { resupplyFields: { name: 'Stehekin PO' }, resupplyStatus: 'shipped' }
    expect(parse(food)).toMatchObject(food)
  })

  it('numbers a meal day that is missing n by its position', () => {
    expect(parse({ meals: [day(1), without(day(0), 'n')] }).meals?.map((m) => m.n)).toEqual([1, 2])
  })
})

// Regression for 396bc42: one bad element used to blank the whole list, and the
// UI then saved that empty list over the person's real data.
describe('storedFoodSchema — bad elements are dropped one by one', () => {
  it('drops a meal day that is not an object but keeps the rest', () => {
    const meals = parse({ meals: [day(1), 'not a meal', null, day(2)] }).meals
    expect(meals?.map((m) => m.n)).toEqual([1, 2])
  })

  it('keeps an unrecognisable meal object as a blank legacy day at its position', () => {
    // Every legacy field has a fallback, so any object matches the legacy shape.
    const meals = parse({ meals: [day(1), { n: 'x' }] }).meals
    expect(meals?.[1]).toEqual({ n: 2, breakfast: '', lunch: '', dinner: '', snacks: '', kcal: 0, weightOz: undefined })
  })

  it('drops a malformed resupply stop but keeps the rest', () => {
    const stops = parse({ resupplyStops: [stop('s1'), { name: 'no id' }, null, stop('s2')] }).resupplyStops
    expect(stops?.map((s) => s.id)).toEqual(['s1', 's2'])
  })
})

describe('storedFoodSchema — bad leaf values fall back to defaults', () => {
  it('defaults bad numbers and strings on a meal item', () => {
    const bad = { ...ITEM, name: 42, kcal: 'lots', qty: 'two' }
    const item = parse({ meals: [day(1, [bad])] }).meals?.[0]
    expect(item && 'items' in item ? item.items.breakfast[0] : undefined)
      .toEqual({ ...ITEM, name: '', kcal: 0, qty: undefined })
  })

  it('gives a meal item without an id a fresh one', () => {
    const item = parse({ meals: [day(1, [without(ITEM, 'id')])] }).meals?.[0]
    const id = item && 'items' in item ? item.items.breakfast[0].id : undefined
    expect(id).toEqual(expect.any(String))
    expect(id).not.toBe('')
  })

  it('empties a meal slot that is not an array, keeping the day', () => {
    const meals = parse({ meals: [{ n: 1, items: { ...EMPTY_SLOTS, lunch: 'sandwich' } }] }).meals
    expect(meals).toEqual([{ n: 1, items: EMPTY_SLOTS }])
  })

  it('treats an unknown resupply status as unconfirmed', () => {
    expect(parse({ resupplyStops: [stop('s1', 'lost')] }).resupplyStops?.[0].status).toBe('unconfirmed')
  })

  it('drops top-level fields of the wrong type instead of failing', () => {
    expect(parse({ meals: 'none', mealsLocked: 'yes', targets: 7, resupplyStops: {} })).toEqual({
      meals: undefined, mealsLocked: undefined, targets: undefined, resupplyStops: undefined,
    })
  })
})

describe('fetchMyFood', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns null when the caller has not saved any food yet', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { food: null } })
    await expect(fetchMyFood('t1')).resolves.toBeNull()
  })

  it('parses the stored food leniently', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: { food: { meals: [day(1), 'junk'] } } })
    const food = await fetchMyFood('t1')
    expect(food?.meals).toHaveLength(1)
  })

  it('rejects a response that is not a food envelope', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ data: '<html>' })
    await expect(fetchMyFood('t1')).rejects.toThrow()
  })
})
