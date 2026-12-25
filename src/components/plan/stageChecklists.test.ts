// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { allStageChecklists, stageChecklist, type ChecklistContext, type ChecklistEntry } from './stageChecklists'
import type { PlanData, PlanRouteData, PlanWeatherData } from './types'
import type { StoredFood } from '../../lib/planFood'
import type { GroupItem, Pack, PackedItem } from '../../lib/planGear'

// Journal is out of test scope until its stage gaps close (TODO.md → Wizard Stage Gaps); Depart's list is tested in stages/depart.

const NO_CTX: ChecklistContext = { resupplyWaypointIds: [] }

const doneTexts = (list: ChecklistEntry[] | null) => (list ?? []).filter((c) => c.done).map((c) => c.text)
const texts = (list: ChecklistEntry[] | null) => (list ?? []).map((c) => c.text)

type Segment = PlanRouteData['segments'][number]

function segment(overrides: Partial<Segment> = {}): Segment {
  return { n: 1, name: 'Snow Lakes', mi: 6.5, gain: 4200, notes: '', ...overrides }
}

function route(overrides: Partial<PlanRouteData>): PlanData {
  return { route: { segments: [], sourceFiles: [], checklist: [], ...overrides } }
}

function weather(overrides: Partial<PlanWeatherData>): PlanData {
  return {
    weather: {
      historicalReviewed: false, forecastChecked: false, gearAdjusted: false, departureRisk: null, notes: '',
      ...overrides,
    },
  }
}

describe('route checklist', () => {
  const ROUTE_ITEMS = [
    'Route picked', 'Entry trailhead set', 'Exit trailhead set', 'Distance confirmed',
    'Elevation gain confirmed', 'Segments reviewed', 'Exposure & water annotated',
  ]

  it('starts from the default list, nothing done', () => {
    const list = stageChecklist('route', {}, NO_CTX)
    expect(texts(list)).toEqual(ROUTE_ITEMS)
    expect(doneTexts(list)).toEqual([])
  })

  it('keeps saved done flags and drops items no longer in the default list', () => {
    const plan = route({
      checklist: [
        { text: 'Route picked', done: true },
        { text: 'Renamed long ago', done: true },
        { text: 'Distance confirmed', done: false },
      ],
    })
    const list = stageChecklist('route', plan, NO_CTX)
    expect(texts(list)).toEqual(['Route picked', 'Distance confirmed'])
    expect(doneTexts(list)).toEqual(['Route picked'])
  })

  it('falls back to the defaults when every saved item is stale', () => {
    const plan = route({ checklist: [{ text: 'Renamed long ago', done: true }] })
    expect(texts(stageChecklist('route', plan, NO_CTX))).toEqual(ROUTE_ITEMS)
  })

  describe('"Exposure & water annotated" is derived from the segments', () => {
    const savedDone = [{ text: 'Exposure & water annotated', done: true }]

    it('is done when every segment has exposure and water', () => {
      const plan = route({
        segments: [segment({ exposure: 'low', water: 'reliable' }), segment({ n: 2, exposure: 'high', water: 'dry' })],
      })
      expect(doneTexts(stageChecklist('route', plan, NO_CTX))).toEqual(['Exposure & water annotated'])
    })

    it('is not done when one segment is missing water, whatever was saved', () => {
      const plan = route({
        checklist: savedDone,
        segments: [segment({ exposure: 'low', water: 'reliable' }), segment({ n: 2, exposure: 'med' })],
      })
      expect(doneTexts(stageChecklist('route', plan, NO_CTX))).toEqual([])
    })

    it('is not done with no segments, whatever was saved', () => {
      expect(doneTexts(stageChecklist('route', route({ checklist: savedDone }), NO_CTX))).toEqual([])
    })
  })
})

describe('weather checklist', () => {
  it('has three items, none done, before anything is reviewed', () => {
    const list = stageChecklist('weather', {}, NO_CTX)
    expect(texts(list)).toEqual(['Historical climate reviewed', 'Forecast checked', 'Departure window assessed'])
    expect(doneTexts(list)).toEqual([])
  })

  it('counts the departure window as assessed once a risk is set', () => {
    const plan = weather({ historicalReviewed: true, forecastChecked: true, departureRisk: 'low' })
    expect(doneTexts(stageChecklist('weather', plan, NO_CTX))).toHaveLength(3)
  })

  // Gear owns that item: it's ticked where the gear is, and counts toward Gear.
  it.each(['low', 'moderate', 'high'] as const)('can be completed at %s risk, with no gear-adjustment item', (risk) => {
    const plan = weather({ historicalReviewed: true, forecastChecked: true, departureRisk: risk })
    const list = stageChecklist('weather', plan, NO_CTX)
    expect(texts(list)).not.toContain('Gear adjusted for conditions')
    expect(doneTexts(list)).toHaveLength(list?.length ?? -1)
  })
})

describe('gear checklist', () => {
  const packed = (overrides: Partial<PackedItem> = {}): PackedItem => ({
    gearItemId: 'g1', name: 'Tarp', category: 'shelter', weightGrams: 400, qty: 1, use: 'carried',
    addedForTrip: false, leftHome: false, ...overrides,
  })
  const pack = (...items: PackedItem[]): Pack => ({ items, waterLiters: 0, reviewed: true })
  const group = (overrides: Partial<GroupItem> = {}): GroupItem => ({
    id: 'x', name: 'Stove', category: 'kitchen', weightGrams: 200, qty: 1, carriedBySub: 'a', ...overrides,
  })
  const gear = (plan: PlanData, myGear: Pack | null) => stageChecklist('gear', plan, { ...NO_CTX, myGear })

  it('only asks for a reviewed pack when nothing else applies', () => {
    expect(texts(gear({}, null))).toEqual(['Pack reviewed for this trip'])
    expect(doneTexts(gear({}, pack(packed())))).toEqual(['Pack reviewed for this trip'])
    expect(doneTexts(gear({}, pack(packed({ leftHome: true }))))).toEqual([])
  })

  it("doesn't count a pack copied in automatically until its owner has looked at it", () => {
    expect(doneTexts(gear({}, { items: [packed()], waterLiters: 0, reviewed: false }))).toEqual([])
  })

  it('asks for a canister when Food needs one, and counts one carried as group gear', () => {
    const plan: PlanData = { food: { bearCanNeed: 'required' } }
    expect(doneTexts(gear(plan, pack(packed())))).not.toContain('Bear-resistant storage packed')
    expect(doneTexts(gear(plan, pack(packed({ category: 'food-storage', sidedness: 'hard' }))))).toContain('Bear-resistant storage packed')
    // A commercial soft bag (an Ursack) counts; storage with no sidedness recorded (homemade) doesn't.
    expect(doneTexts(gear(plan, pack(packed({ category: 'food-storage', sidedness: 'soft' }))))).toContain('Bear-resistant storage packed')
    expect(doneTexts(gear(plan, pack(packed({ category: 'food-storage' }))))).not.toContain('Bear-resistant storage packed')
    const withGroupCan: PlanData = { ...plan, gear: { groupItems: [group({ category: 'food-storage', sidedness: 'hard' })] } }
    expect(doneTexts(gear(withGroupCan, null))).toContain('Bear-resistant storage packed')
    expect(texts(gear({ food: { bearCanNeed: 'not_needed' } }, null))).not.toContain('Bear-resistant storage packed')
  })

  it('asks for carriers once there is group gear', () => {
    const plan = (carriedBySub: string | null): PlanData => ({ gear: { groupItems: [group(), group({ id: 'y', carriedBySub })] } })
    expect(doneTexts(gear(plan(null), null))).not.toContain('Group gear has carriers')
    expect(doneTexts(gear(plan('b'), null))).toContain('Group gear has carriers')
  })

  it('asks for a conditions check on a risky departure only', () => {
    const risky = weather({ departureRisk: 'moderate' })
    expect(doneTexts(gear(risky, null))).toEqual([])
    expect(doneTexts(gear({ ...risky, gear: { groupItems: [], gearAdjusted: true } }, null))).toEqual(['Gear adjusted for conditions'])
    // Ticked before the rebuild, when the flag lived on Weather.
    expect(doneTexts(gear(weather({ departureRisk: 'high', gearAdjusted: true }), null))).toEqual(['Gear adjusted for conditions'])
    expect(texts(gear(weather({ departureRisk: 'low' }), null))).not.toContain('Gear adjusted for conditions')
  })

})

describe('permits checklist', () => {
  it('has three items, none done, with no permits', () => {
    const list = stageChecklist('permits', {}, NO_CTX)
    expect(texts(list)).toEqual(['Permit added', 'Party size confirmed', 'Walk-up backup planned'])
    expect(doneTexts(list)).toEqual([])
  })

  it('tracks a permit, party size and backup independently', () => {
    const plan: PlanData = {
      permits: {
        permitFree: false, partyConfirmed: true,
        permits: [{ id: 'p1', type: 'lottery', name: 'Enchantments', agency: 'USFS', why: '', fields: {}, party: 4 }],
      },
    }
    expect(doneTexts(stageChecklist('permits', plan, NO_CTX))).toEqual(['Permit added', 'Party size confirmed'])
  })

  it('is complete once the route is confirmed permit-free', () => {
    const list = stageChecklist('permits', { permits: { permits: [], permitFree: true } }, NO_CTX)
    expect(texts(list)).toEqual(['Route reviewed for permits', 'Confirmed — no permits required'])
    expect(doneTexts(list)).toEqual(texts(list))
  })
})

describe('food checklist', () => {
  const targets = (calories: string, protein = '') => ({ calories, protein, fat: '', carbs: '' })

  function stop(id: string, status: 'unconfirmed' | 'shipped') {
    return { id, name: 'Stehekin PO', resupplyDay: '3', shipBy: '', daysInBox: '', holdAddress: '', status }
  }

  const food = (myFood: StoredFood | null, ctx: Partial<ChecklistContext> = {}, plan: PlanData = {}) =>
    doneTexts(stageChecklist('food', plan, { ...NO_CTX, ...ctx, myFood }))

  it('has three items, none done, on a trip without resupply stops', () => {
    const list = stageChecklist('food', {}, NO_CTX)
    expect(texts(list)).toEqual(['Daily calories set', 'Bear-can need set', 'Trail meals locked'])
    expect(doneTexts(list)).toEqual([])
  })

  it('uses account macro defaults until the plan saves its own targets', () => {
    expect(food(null, { macroDefaults: { calories: '3000', protein: '120' } }))
      .toEqual(['Daily calories set'])
  })

  it('follows account defaults for any target the trip saved blank', () => {
    expect(food({ targets: targets('') }, { macroDefaults: { calories: '3000', protein: '120' } }))
      .toEqual(['Daily calories set'])
  })

  it('does not count whitespace-only targets as set', () => {
    expect(food({ targets: targets('  ', '\t') })).not.toContain('Daily calories set')
  })

  describe('resupply', () => {
    const ctx = { resupplyWaypointIds: ['w1', 'w2'] }

    it('adds a resupply item, before bear-can, once the route has a stop', () => {
      expect(texts(stageChecklist('food', {}, { ...NO_CTX, ...ctx }))).toEqual([
        'Daily calories set', 'Resupply confirmed', 'Bear-can need set', 'Trail meals locked',
      ])
    })

    it('is confirmed when every resupply waypoint has a shipped stop', () => {
      expect(food({ resupplyStops: [stop('w1', 'shipped'), stop('w2', 'shipped')] }, ctx)).toContain('Resupply confirmed')
    })

    it('is not confirmed while one stop is unconfirmed', () => {
      expect(food({ resupplyStops: [stop('w1', 'shipped'), stop('w2', 'unconfirmed')] }, ctx)).not.toContain('Resupply confirmed')
    })

    it('is not confirmed while a waypoint has no stop yet', () => {
      expect(food({ resupplyStops: [stop('w1', 'shipped')] }, ctx)).not.toContain('Resupply confirmed')
    })
  })

  it("reads the bear-can need from the shared plan, not the person's food", () => {
    expect(food(null, {}, { food: { bearCanNeed: 'not_needed' } })).toContain('Bear-can need set')
  })

  it('tracks locked meals from the person’s own food', () => {
    expect(food({ mealsLocked: true })).toContain('Trail meals locked')
  })
})

describe('allStageChecklists', () => {
  it('builds one checklist per requested stage', () => {
    const all = allStageChecklists(['route', 'permits'], { permits: { permits: [], permitFree: true } }, NO_CTX)
    expect(Object.keys(all)).toEqual(['route', 'permits'])
    expect(doneTexts(all.permits ?? null)).toHaveLength(2)
  })
})
