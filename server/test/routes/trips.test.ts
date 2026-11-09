import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { Trip } from '../../src/models/Trip'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, tripBody, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)
const waypoint = { id: 'w1', type: 'campsite', label: 'Lake camp', lat: 47.5, lon: -120.8 }

let tripId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip()
})

describe('trip CRUD', () => {
  it('creates a trip owned by the caller, ignoring a client-supplied owner or party', async () => {
    const res = await as.stranger.post('/api/trips').send({ ...tripBody, ownerSub: USERS.owner.sub, sharedWith: [{ sub: 'x' }] })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ ownerSub: USERS.stranger.sub, sharedWith: [] })
  })

  it('lists owned and shared trips, never other people’s', async () => {
    await as.stranger.post('/api/trips').send({ ...tripBody, title: 'Stranger trip' })
    const titles = async (who: keyof typeof as) => (await as[who].get('/api/trips')).body.map((t: { title: string }) => t.title)
    expect(await titles('owner')).toEqual(['Enchantments'])
    expect(await titles('viewer')).toEqual(['Enchantments'])
    expect(await titles('stranger')).toEqual(['Stranger trip'])
  })

  it('populates collaborator names and roles', async () => {
    const res = await as.viewer.get(`/api/trips/${tripId}`)
    expect(res.body.ownerName).toBe('Test Owner')
    expect(res.body.sharedWith).toEqual([
      { sub: USERS.editor.sub, name: 'Test Editor', role: 'edit' },
      { sub: USERS.viewer.sub, name: 'Test Viewer', role: 'read' },
    ])
  })

  // Regressions: Mongoose validation errors used to surface as 500s.
  it.each([
    ['a create missing required fields', () => as.owner.post('/api/trips').send({ title: 'No dates' })],
    ['an update with an invalid date', () => as.owner.put(`/api/trips/${tripId}`).send({ startDate: 'not-a-date' })],
  ])('400s %s', async (_case, send) => {
    expect((await send()).status).toBe(400)
  })

  it('400s a malformed id and 404s a missing trip', async () => {
    expect((await as.owner.get('/api/trips/not-an-id')).status).toBe(400)
    expect((await as.owner.get('/api/trips/0123456789abcdef01234567')).status).toBe(404)
  })
})

describe('trip roles', () => {
  it.each([
    ['owner', 200, 200, 204],
    ['editor', 200, 200, 403],
    ['viewer', 200, 403, 403],
    ['stranger', 403, 403, 403],
  ] as const)('%s → GET %d, PUT %d, DELETE %d', async (who, get, put, del) => {
    expect((await as[who].get(`/api/trips/${tripId}`)).status).toBe(get)
    expect((await as[who].put(`/api/trips/${tripId}`).send({ title: 'Renamed' })).status).toBe(put)
    expect((await as[who].delete(`/api/trips/${tripId}`)).status).toBe(del)
  })

  it('keeps an editor from rewriting the party or the owner', async () => {
    const res = await as.editor.put(`/api/trips/${tripId}`).send({ sharedWith: [], ownerSub: USERS.editor.sub, title: 'Mine now' })
    expect(res.status).toBe(200)
    const trip = await Trip.findById(tripId).lean()
    expect(trip).toMatchObject({ ownerSub: USERS.owner.sub, title: 'Mine now' })
    expect(trip?.sharedWith).toHaveLength(2)
  })

  it('only returns pending invites to the owner', async () => {
    expect((await as.owner.get(`/api/trips/${tripId}`)).body.pendingInvites).toEqual([])
    expect((await as.editor.get(`/api/trips/${tripId}`)).body).not.toHaveProperty('pendingInvites')
  })
})

describe('trip updates', () => {
  afterEach(() => vi.restoreAllMocks())

  it('writes cast fields, raw geometry and stage patches together and bumps updatedAt', async () => {
    const before = await Trip.findById(tripId).lean()
    const track = { type: 'LineString', coordinates: [[-120.8, 47.5, 1500], [-120.7, 47.6, 1600]] }
    const res = await as.owner.put(`/api/trips/${tripId}`).send({
      title: 'Renamed', startDate: '2026-08-01', gpxTracks: [track], planStages: { weather: { checked: true } },
    })
    expect(res.status).toBe(200)
    const trip = await Trip.findById(tripId).lean()
    expect(trip).toMatchObject({ title: 'Renamed', gpxTracks: [track], planStages: { weather: { checked: true } } })
    expect(trip?.startDate).toEqual(new Date('2026-08-01'))
    expect(trip!.updatedAt.getTime()).toBeGreaterThan(before!.updatedAt.getTime())
  })

  // Regression: the plain fields used to be saved first, then waypoints / tracks /
  // stages in a second write — a failure there left the first half stored.
  it('stores nothing when the waypoints write fails', async () => {
    const updateOne = Trip.collection.updateOne.bind(Trip.collection)
    vi.spyOn(Trip.collection, 'updateOne').mockImplementation((filter, update, options) =>
      JSON.stringify(update).includes('"waypoints"')
        ? Promise.reject(new Error('transient'))
        : updateOne(filter, update, options))
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed', waypoints: [waypoint] })
    expect(res.status).toBe(500)
    const trip = await Trip.findById(tripId).lean()
    expect(trip).toMatchObject({ title: 'Enchantments' })
    expect(trip?.waypoints).toBeUndefined()
  })
})

describe('trip waypoints', () => {
  it('stores valid waypoints on create and update', async () => {
    const created = await as.owner.post('/api/trips').send({ ...tripBody, waypoints: [waypoint] })
    expect(created.body.waypoints).toEqual([waypoint])
    const moved = { ...waypoint, lat: 47.6 }
    const updated = await as.owner.put(`/api/trips/${created.body._id}`).send({ waypoints: [moved] })
    expect(updated.body.waypoints).toEqual([moved])
  })

  it('400s a bad waypoint on create and leaves nothing behind', async () => {
    const res = await as.owner.post('/api/trips').send({ ...tripBody, title: 'Bad', waypoints: [{ ...waypoint, type: 'volcano' }] })
    expect(res.status).toBe(400)
    expect(await Trip.countDocuments({ title: 'Bad' })).toBe(0)
  })

  it('400s a bad waypoint on update without applying the rest of the body', async () => {
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed', waypoints: [{ ...waypoint, lat: 200 }] })
    expect(res.status).toBe(400)
    expect((await Trip.findById(tripId).lean())?.title).toBe('Enchantments')
  })
})
