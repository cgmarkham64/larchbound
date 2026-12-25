import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { PlanDepart } from '../../src/models/PlanDepart'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

let tripId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip()
})

const departUrl = () => `/api/trips/${tripId}/depart`
const tripUrl = () => `/api/trips/${tripId}`
const item = (id: string, done = false, text = `Item ${id}`) => ({ id, text, done })
const mine = (items: unknown, extra = {}) => ({ depart: { items, tripContacts: [], hiddenContactIds: [], ...extra } })
const contact = (id: string, extra = {}) => ({ id, name: `Person ${id}`, phone: '415-555-0142', expectsCheckIn: false, ...extra })

describe('per-person Depart list', () => {
  it('starts empty, saves, and is private to each caller — viewers included', async () => {
    expect((await as.viewer.get(departUrl())).body).toEqual({ depart: null })
    await as.owner.put(departUrl()).send({ items: [item('phone', true)] })
    expect((await as.viewer.put(departUrl()).send({ items: [item('bottles')] })).status).toBe(200)

    expect((await as.owner.get(departUrl())).body).toEqual(mine([item('phone', true)]))
    expect((await as.viewer.get(departUrl())).body).toEqual(mine([item('bottles')]))
    expect((await as.editor.get(departUrl())).body).toEqual({ depart: null })
  })

  it('keeps an emptied list, so the defaults never come back', async () => {
    await as.owner.put(departUrl()).send({ items: [] })
    expect((await as.owner.get(departUrl())).body).toEqual(mine([]))
  })

  it('trims text and drops anything but id, text and done', async () => {
    await as.owner.put(departUrl()).send({ items: [{ ...item('a', false, '  Snacks  '), doneBySub: 'x', extra: 1 }] })
    expect((await as.owner.get(departUrl())).body).toEqual(mine([item('a', false, 'Snacks')]))
  })

  it('403s a stranger and 400s a bad list', async () => {
    expect((await as.stranger.get(departUrl())).status).toBe(403)
    expect((await as.stranger.put(departUrl()).send({ items: [] })).status).toBe(403)
    expect((await as.owner.put(departUrl()).send({})).status).toBe(400)
    for (const items of [null, 'x', [item('a'), item('a')], [{ id: 'a', text: ' ', done: false }], [{ id: 'a', text: 'x', done: 'yes' }], [item('a', false, 'x'.repeat(121))]]) {
      expect((await as.owner.put(departUrl()).send({ items })).status).toBe(400)
    }
  })
})

describe("this trip's contacts", () => {
  it('saves contacts and hidden ids without touching the checklist, or the reverse', async () => {
    await as.owner.put(departUrl()).send({ tripContacts: [contact('sar')], hiddenContactIds: ['mom'] })
    expect((await as.owner.get(departUrl())).body).toEqual(mine(null, { tripContacts: [contact('sar')], hiddenContactIds: ['mom'] }))

    await as.owner.put(departUrl()).send({ items: [item('a')] })
    expect((await as.owner.get(departUrl())).body).toEqual(mine([item('a')], { tripContacts: [contact('sar')], hiddenContactIds: ['mom'] }))
  })

  it('400s a bad contact or id list', async () => {
    const bad = [
      { tripContacts: [contact('a', { phone: 'call me' })] },
      { tripContacts: [contact('a', { name: '' })] },
      { tripContacts: [contact('a'), contact('a')] },
      { tripContacts: Array.from({ length: 21 }, (_, i) => contact(String(i))) },
      { hiddenContactIds: [1] },
    ]
    for (const body of bad) expect((await as.owner.put(departUrl()).send(body)).status).toBe(400)
  })

  it('drops fields beyond name, relationship, phone and the check-in flag', async () => {
    const res = await as.owner.put(departUrl()).send({ tripContacts: [{ ...contact('a', { relationship: ' Sister ' }), notes: 'insulin in the lid' }] })
    expect(res.body.depart.tripContacts).toEqual([contact('a', { relationship: 'Sister' })])
  })
})

describe('Depart cleanup', () => {
  beforeEach(async () => {
    await Promise.all([as.owner, as.editor, as.viewer].map((c) => c.put(departUrl()).send({ items: [item('a')] })))
  })

  const subsWithLists = async () => (await PlanDepart.find({ tripId }).lean()).map((r) => r.sub).sort()

  it('removes everyone’s list when the trip is deleted', async () => {
    await as.owner.delete(tripUrl())
    expect(await subsWithLists()).toEqual([])
  })

  it('removes a member’s list when they leave or are removed', async () => {
    await as.viewer.delete(`${tripUrl()}/leave`)
    await as.owner.delete(`${tripUrl()}/share/${USERS.editor.sub}`)
    expect(await subsWithLists()).toEqual([USERS.owner.sub])
  })
})

describe('party items in planStages.depart', () => {
  const saveParty = (client: typeof as.owner, items: unknown) =>
    client.put(tripUrl()).send({ planStages: { depart: { items } } })
  const partyItems = async () => (await as.owner.get(tripUrl())).body.planStages.depart.items

  it('stamps who ticked each item, ignoring what the client says', async () => {
    await saveParty(as.editor, [{ ...item('permits', true), doneBySub: USERS.owner.sub }, item('messenger')])
    expect(await partyItems()).toEqual([{ ...item('permits', true), doneBySub: USERS.editor.sub }, item('messenger')])
  })

  it('keeps the first person to tick an item, and clears it on untick', async () => {
    await saveParty(as.editor, [item('permits', true)])
    await saveParty(as.owner, [item('permits', true), item('messenger', true)])
    expect(await partyItems()).toEqual([
      { ...item('permits', true), doneBySub: USERS.editor.sub },
      { ...item('messenger', true), doneBySub: USERS.owner.sub },
    ])
    await saveParty(as.owner, [item('permits'), item('messenger', true)])
    expect(await partyItems()).toEqual([item('permits'), { ...item('messenger', true), doneBySub: USERS.owner.sub }])
  })

  it('400s a bad party list', async () => {
    expect((await saveParty(as.owner, [item('a'), item('a')])).status).toBe(400)
  })

  it('saves shared trip notes, capped in length', async () => {
    const res = await as.editor.put(tripUrl()).send({ planStages: { depart: { notes: 'Meet at the ranger station, 6am' } } })
    expect(res.body.planStages.depart).toEqual({ notes: 'Meet at the ranger station, 6am' })
    expect((await as.editor.put(tripUrl()).send({ planStages: { depart: { notes: 'x'.repeat(4001) } } })).status).toBe(400)
  })

  it('never stores emergency contacts (or anything else) on the shared trip', async () => {
    const res = await as.owner.put(tripUrl()).send({ planStages: { depart: { notes: 'n', contacts: [contact('mom')], reminders: [] } } })
    expect(res.body.planStages.depart).toEqual({ notes: 'n' })
  })

  it("won't let a viewer tick a party item", async () => {
    expect((await saveParty(as.viewer, [item('permits', true)])).status).toBe(403)
  })
})
