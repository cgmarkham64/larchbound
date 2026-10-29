import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { JournalDay } from '../../src/models/JournalDay'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

let tripId: string
let dayId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip()
  dayId = String((await JournalDay.create({ tripId, date: '2026-09-10', dayNumber: 1, title: 'Day one' }))._id)
})

const newDay = () => ({ tripId, date: '2026-09-11', dayNumber: 2, title: 'Day two' })

describe('journal days', () => {
  it('lists a trip’s days in day order for anyone who can read the trip', async () => {
    await JournalDay.create({ tripId, date: '2026-09-09', dayNumber: 0 })
    for (const who of ['owner', 'editor', 'viewer'] as const) {
      const res = await as[who].get(`/api/journal-days?tripId=${tripId}`)
      expect(res.status).toBe(200)
      expect(res.body.map((d: { dayNumber: number }) => d.dayNumber)).toEqual([0, 1])
    }
  })

  it('403s a stranger reading and 400s a missing tripId', async () => {
    expect((await as.stranger.get(`/api/journal-days?tripId=${tripId}`)).status).toBe(403)
    expect((await as.owner.get('/api/journal-days')).status).toBe(400)
  })

  it('lets the owner create, update and delete', async () => {
    expect((await as.owner.post('/api/journal-days').send(newDay())).status).toBe(201)
    const updated = await as.owner.put(`/api/journal-days/${dayId}`).send({ title: 'Edited' })
    expect(updated.body.title).toBe('Edited')
    expect((await as.owner.delete(`/api/journal-days/${dayId}`)).status).toBe(204)
    expect(await JournalDay.countDocuments({ tripId })).toBe(1)
  })

  it.each(['editor', 'viewer', 'stranger'] as const)('403s every write from the %s', async (who) => {
    expect((await as[who].post('/api/journal-days').send(newDay())).status).toBe(403)
    expect((await as[who].put(`/api/journal-days/${dayId}`).send({ title: 'x' })).status).toBe(403)
    expect((await as[who].delete(`/api/journal-days/${dayId}`)).status).toBe(403)
    expect(await JournalDay.findById(dayId).lean()).toMatchObject({ title: 'Day one' })
  })

  it('never moves an entry to another trip on update', async () => {
    const otherTrip = await seedSharedTrip({ ownerSub: USERS.stranger.sub, sharedWith: [] })
    await as.owner.put(`/api/journal-days/${dayId}`).send({ tripId: otherTrip, title: 'Moved?' })
    expect(String((await JournalDay.findById(dayId).lean())?.tripId)).toBe(tripId)
  })

  // Regressions: each used to 500 (and page us) instead of rejecting the input — or, for a repeated tripId, slip past the check.
  it.each([
    ['GET with a malformed tripId', 400, () => as.owner.get('/api/journal-days?tripId=bad')],
    ['GET with a repeated tripId', 400, () => as.owner.get(`/api/journal-days?tripId=${tripId}&tripId=${tripId}`)],
    ['POST with a malformed tripId', 400, () => as.owner.post('/api/journal-days').send({ ...newDay(), tripId: 'bad' })],
    ['POST without required fields', 400, () => as.owner.post('/api/journal-days').send({ tripId })],
    ['POST of a day that already exists', 409, () => as.owner.post('/api/journal-days').send({ tripId, date: '2026-09-10', dayNumber: 1 })],
    ['PUT with a malformed id', 400, () => as.owner.put('/api/journal-days/bad').send({})],
    ['PUT with a bad date', 400, () => as.owner.put(`/api/journal-days/${dayId}`).send({ date: 'someday' })],
    ['DELETE with a malformed id', 400, () => as.owner.delete('/api/journal-days/bad')],
  ] as const)('%s → %d', async (_case, status, send) => {
    expect((await send()).status).toBe(status)
  })

  it('deletes a trip’s days with the trip', async () => {
    await as.owner.delete(`/api/trips/${tripId}`)
    expect(await JournalDay.countDocuments()).toBe(0)
  })
})
