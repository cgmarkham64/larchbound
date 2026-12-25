// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { PlanData, PlanWeatherData } from '../../types'
import type { StageChecklists } from '../../stageChecklists'
import type { GroupItem } from '../../../../lib/planGear'
import { EMPTY_MY_DEPART } from '../../../../lib/planDepart'
import { stageChecklist } from '../../stageChecklists'
import {
  addItem, DEFAULT_PARTY_ITEMS, DEFAULT_PERSONAL_ITEMS, MAX_ITEM_LENGTH, MAX_ITEMS, partyItems, personalItems, removeItem, tickedBy, toggleItem,
} from './departChecklist.helpers'
import { itemKey, MAX_SHOWN, overflowByStage, stillOpen } from './leftoverItems.helpers'
import { stageTickPatch } from './stageTicks.helpers'

const WEATHER: PlanWeatherData = {
  historicalReviewed: false, forecastChecked: false, gearAdjusted: false, departureRisk: null, notes: '',
}
// Saved the way the API returns it: untyped JSON.
const depart = (items: unknown): PlanData => JSON.parse(JSON.stringify({ depart: { contacts: [], items } }))

describe('party and personal lists', () => {
  it('show their defaults until first edited', () => {
    expect(partyItems({}).map(i => i.text)).toEqual(DEFAULT_PARTY_ITEMS.map(i => i.text))
    expect(personalItems(null).map(i => i.text)).toEqual(DEFAULT_PERSONAL_ITEMS.map(i => i.text))
    expect([...partyItems({}), ...personalItems(undefined)].every(i => !i.done)).toBe(true)
  })

  it('keep an emptied list empty', () => {
    expect(partyItems(depart([]))).toEqual([])
    expect(personalItems({ ...EMPTY_MY_DEPART, items: [] })).toEqual([])
    expect(personalItems({ ...EMPTY_MY_DEPART, tripContacts: [] }).map(i => i.text)).toEqual(DEFAULT_PERSONAL_ITEMS.map(i => i.text))
  })

  it('drop malformed saved party items', () => {
    const ok = { id: 'a', text: 'Keys', done: true, doneBySub: 'sam' }
    expect(partyItems(depart([ok, { text: 'no id' }, { id: 'b', text: 'x', done: true, doneBySub: 7 }, null, 'x']))).toEqual([ok])
  })

  it("count the party's list plus the caller's own toward the Depart ring", () => {
    const mine = { ...EMPTY_MY_DEPART, items: [{ id: 'm', text: 'Phone', done: true }] }
    const list = stageChecklist('depart', {}, { resupplyWaypointIds: [], myDepart: mine })
    expect(list).toHaveLength(DEFAULT_PARTY_ITEMS.length + 1)
    expect(list?.filter(c => c.done)).toHaveLength(1)
  })
})

describe('editing the list', () => {
  const items = [{ id: 'a', text: 'Keys', done: false }]

  it('toggles and removes by id', () => {
    expect(toggleItem(items, 'a')[0]).toEqual({ id: 'a', text: 'Keys', done: true })
    expect(removeItem(items, 'a')).toEqual([])
  })

  it('records who ticked a party item, and forgets them on untick', () => {
    const ticked = toggleItem(items, 'a', 'sam')
    expect(ticked[0]).toEqual({ id: 'a', text: 'Keys', done: true, doneBySub: 'sam' })
    expect(toggleItem(ticked, 'a', 'jo')[0]).toEqual({ id: 'a', text: 'Keys', done: false })
  })

  it('adds trimmed text, capped in length, and ignores blanks', () => {
    expect(addItem(items, '  Snacks  ', 'b')[1]).toEqual({ id: 'b', text: 'Snacks', done: false })
    expect(addItem(items, '   ', 'b')).toBe(items)
    expect(addItem([], 'x'.repeat(MAX_ITEM_LENGTH + 10), 'b')[0]?.text).toHaveLength(MAX_ITEM_LENGTH)
  })

  it('stops adding at the server limit', () => {
    const full = Array.from({ length: MAX_ITEMS }, (_, i) => ({ id: String(i), text: 'x', done: false }))
    expect(addItem(full, 'one more', 'b')).toBe(full)
  })
})

describe('tickedBy', () => {
  const trip = { ownerSub: 'owner', ownerName: 'Casey', sharedWith: [{ sub: 'jo', name: 'Jo' }] }
  const done = (doneBySub?: string) => ({ id: 'a', text: 'Permits', done: true, doneBySub })

  it('names the person who ticked it, or "you"', () => {
    expect(tickedBy(done('owner'), trip, 'jo')).toBe('Casey')
    expect(tickedBy(done('jo'), trip, 'owner')).toBe('Jo')
    expect(tickedBy(done('jo'), trip, 'jo')).toBe('you')
  })

  it('shows nothing for an open item, an unknown ticker, or someone who left', () => {
    expect(tickedBy({ ...done('jo'), done: false }, trip, 'owner')).toBeNull()
    expect(tickedBy(done(), trip, 'owner')).toBeNull()
    expect(tickedBy(done('gone'), trip, 'owner')).toBeNull()
  })
})

describe('stageTickPatch', () => {
  it('sets a weather flag, keeping the rest of the stage', () => {
    const plan: PlanData = { weather: { ...WEATHER, notes: 'windy' } }
    expect(stageTickPatch('weather', 'Forecast checked', plan, true)).toEqual({ weather: { ...WEATHER, notes: 'windy', forecastChecked: true } })
  })

  it('sets the permit confirmations', () => {
    const plan: PlanData = { permits: { permits: [], permitFree: false } }
    expect(stageTickPatch('permits', 'Walk-up backup planned', plan, true)).toEqual({ permits: { permits: [], permitFree: false, backupPlanned: true } })
  })

  it('ticks a route item, starting from the default list', () => {
    const plan: PlanData = { route: { segments: [], sourceFiles: [], checklist: [] } }
    const patch = stageTickPatch('route', 'Route picked', plan, true)
    expect(patch?.route?.checklist.find(c => c.text === 'Route picked')?.done).toBe(true)
    expect(patch?.route?.checklist).toHaveLength(7)
  })

  it('sets the gear conditions tick, keeping group gear', () => {
    const groupItems: GroupItem[] = [{ id: 'g', name: 'Stove', category: 'kitchen', weightGrams: 300, qty: 1, carriedBySub: null }]
    const patch = stageTickPatch('gear', 'Gear adjusted for conditions', { gear: { groupItems } }, true)
    expect(patch?.gear).toEqual({ groupItems, gearAdjusted: true })
  })

  it("won't tick what's worked out from data, or a stage not yet opened", () => {
    expect(stageTickPatch('route', 'Exposure & water annotated', { route: { segments: [], sourceFiles: [], checklist: [] } }, true)).toBeNull()
    expect(stageTickPatch('weather', 'Departure window assessed', { weather: WEATHER }, true)).toBeNull()
    expect(stageTickPatch('permits', 'Permit added', { permits: { permits: [], permitFree: false } }, true)).toBeNull()
    expect(stageTickPatch('weather', 'Forecast checked', {}, true)).toBeNull()
    expect(stageTickPatch('food', 'Trail meals locked', {}, true)).toBeNull()
  })
})

describe('stillOpen', () => {
  const checklists: StageChecklists = {
    route:   [{ text: 'Route picked', done: false }],
    weather: [{ text: 'Historical climate reviewed', done: true }, { text: 'Forecast checked', done: false }],
    food:    [{ text: 'Daily calories set', done: false }],
    depart:  [{ text: 'Keys', done: false }],
    journal: null,
  }
  const plan: PlanData = { weather: WEATHER }
  const open = (overrides = {}, canEdit = true, lists = checklists) => stillOpen({ checklists: lists, plan, overrides, canEdit })

  it("lists only the earlier stages' open items, ones Depart can tick first", () => {
    expect(open().map(i => [i.stage, i.text, i.tickable])).toEqual([
      ['weather', 'Forecast checked', true],
      ['route', 'Route picked', false],
      ['food', 'Daily calories set', false],
    ])
    expect(open()[0]?.label).toBe('Weather')
  })

  it('makes nothing tickable for viewers', () => {
    expect(open({}, false).some(i => i.tickable)).toBe(false)
  })

  it('keeps an item ticked here listed, done, until the saved value changes', () => {
    const ticked = { [itemKey('weather', 'Forecast checked')]: { done: true, from: false } }
    expect(open(ticked).find(i => i.text === 'Forecast checked')?.done).toBe(true)

    // Someone else unticks it after the save landed: the saved value wins again.
    const later = { ...checklists, weather: [{ text: 'Forecast checked', done: true }] }
    const stale = { [itemKey('weather', 'Forecast checked')]: { done: false, from: false } }
    expect(open(stale, true, later).find(i => i.text === 'Forecast checked')?.done).toBe(true)
  })

  it('is empty once every earlier item is done', () => {
    expect(open({}, true, { weather: [{ text: 'Forecast checked', done: true }] })).toEqual([])
  })
})

describe('overflowByStage', () => {
  it('counts the items past the cap per stage, in stage order', () => {
    const many: StageChecklists = {
      gear:  [{ text: 'Pack reviewed for this trip', done: false }],
      route: Array.from({ length: MAX_SHOWN + 2 }, (_, i) => ({ text: `Route item ${i}`, done: false })),
    }
    const items = stillOpen({ checklists: many, plan: {}, overrides: {}, canEdit: true })
    expect(overflowByStage(items.slice(MAX_SHOWN)).map(o => [o.label, o.count])).toEqual([['Route', 2], ['Gear', 1]])
  })
})
