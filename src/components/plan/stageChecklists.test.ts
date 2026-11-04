// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { allStageChecklists, stageChecklist, type ChecklistContext, type ChecklistEntry } from './stageChecklists'
import type { PlanData, PlanRouteData, PlanWeatherData } from './types'
import type { StoredFood } from '../../lib/planFood'

// Gear, Depart and Journal are out of test scope until their stage gaps close (TODO.md → Wizard Stage Gaps).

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

  // The only control for this item lives in Gear, so while that's coming soon it could never be ticked.
  it.each(['low', 'moderate', 'high'] as const)('can be completed at %s risk, with no gear-adjustment item', (risk) => {
    const plan = weather({ historicalReviewed: true, forecastChecked: true, departureRisk: risk })
    const list = stageChecklist('weather', plan, NO_CTX)
    expect(texts(list)).not.toContain('Gear adjusted for conditions')
    expect(doneTexts(list)).toHaveLength(list?.length ?? -1)
  })
})

describe('gear checklist', () => {
  it("doesn't count a checklist an older plan saved while the stage is coming soon", () => {
    const plan: PlanData = { gear: { categories: [], unlockChecklist: [{ text: 'Shelter packed', done: true }] } }
    expect(stageChecklist('gear', plan, NO_CTX)).toBeNull()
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

  it('has four items, none done, on a trip without resupply stops', () => {
    const list = stageChecklist('food', {}, NO_CTX)
    expect(texts(list)).toEqual(['Daily calories set', 'Protein target', 'Bear-can need set', 'Trail meals locked'])
    expect(doneTexts(list)).toEqual([])
  })

  it('uses account macro defaults until the plan saves its own targets', () => {
    expect(food(null, { macroDefaults: { calories: '3000', protein: '120' } }))
      .toEqual(['Daily calories set', 'Protein target'])
  })

  it("prefers the plan's saved targets over account defaults, even when blank", () => {
    expect(food({ targets: targets('') }, { macroDefaults: { calories: '3000', protein: '120' } }))
      .toEqual([])
  })

  it('does not count whitespace-only targets as set', () => {
    expect(food({ targets: targets('  ', '\t') })).not.toContain('Daily calories set')
  })

  describe('resupply', () => {
    const ctx = { resupplyWaypointIds: ['w1', 'w2'] }

    it('adds a resupply item, before bear-can, once the route has a stop', () => {
      expect(texts(stageChecklist('food', {}, { ...NO_CTX, ...ctx }))).toEqual([
        'Daily calories set', 'Protein target', 'Resupply confirmed', 'Bear-can need set', 'Trail meals locked',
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
