// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { EmergencyContact } from '../../../../lib/contacts'
import { EMPTY_MY_DEPART, type MyDepart } from '../../../../lib/planDepart'
import { tripContactActions } from './tripContactActions'

const c = (id: string, name = `Person ${id}`): EmergencyContact => ({ id, name, phone: '415-555-0142', expectsCheckIn: false })
const values = (name: string) => ({ name, relationship: '', phone: '760-878-0383', expectsCheckIn: false })

// In-memory stores, written synchronously like the query cache.
function setup(usual: EmergencyContact[] = [], trip: Partial<MyDepart> = {}) {
  const state = { usual, trip: { ...EMPTY_MY_DEPART, ...trip } }
  const actions = tripContactActions({
    usual: () => state.usual,
    saveUsual: next => { state.usual = next },
    trip: () => state.trip,
    saveTrip: patch => { state.trip = { ...state.trip, ...patch } },
  })
  return { state, actions }
}

describe('tripContactActions', () => {
  it('adds to every trip or just this one', () => {
    const { state, actions } = setup()
    actions.add(values('Mom'), 'every')
    actions.add(values('Inyo SAR'), 'trip')
    expect(state.usual.map(x => x.name)).toEqual(['Mom'])
    expect(state.trip.tripContacts.map(x => x.name)).toEqual(['Inyo SAR'])
  })

  it('edits a usual contact everywhere, or keeps an edited copy for this trip only', () => {
    const { state, actions } = setup([c('mom', 'Mom')])
    actions.editUsual('mom', values('Mom (cell)'), 'every')
    expect(state.usual).toEqual([{ id: 'mom', name: 'Mom (cell)', phone: '760-878-0383', expectsCheckIn: false }])

    actions.editUsual('mom', values('Mom at the cabin'), 'trip')
    expect(state.usual[0]?.name).toBe('Mom (cell)')
    expect(state.trip.hiddenContactIds).toEqual(['mom'])
    expect(state.trip.tripContacts.map(x => x.name)).toEqual(['Mom at the cabin'])
  })

  it('leaves a usual contact off this trip and adds it back', () => {
    const { state, actions } = setup([c('mom')])
    actions.leaveOff('mom')
    actions.leaveOff('mom')
    expect(state.trip.hiddenContactIds).toEqual(['mom'])
    actions.addBack('mom')
    expect(state.trip.hiddenContactIds).toEqual([])
  })

  it("moves a trip contact to every trip, and deletes either kind", () => {
    const { state, actions } = setup([c('mom')], { tripContacts: [c('sar'), c('ranger')] })
    actions.makeUsual('sar')
    expect(state.usual.map(x => x.id)).toEqual(['mom', 'sar'])
    expect(state.trip.tripContacts.map(x => x.id)).toEqual(['ranger'])
    actions.removeTrip('ranger')
    actions.deleteUsual('mom')
    expect(state.trip.tripContacts).toEqual([])
    expect(state.usual.map(x => x.id)).toEqual(['sar'])
  })
})
