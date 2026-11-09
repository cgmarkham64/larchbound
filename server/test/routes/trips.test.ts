import { Types } from 'mongoose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { Loadout } from '../../src/models/Loadout'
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
    const findOneAndUpdate = Trip.collection.findOneAndUpdate.bind(Trip.collection)
    // ...args, not named params: vi.spyOn types the 2-arg overload, but the
    // caller's { returnDocument } options still pass through at runtime.
    vi.spyOn(Trip.collection, 'findOneAndUpdate').mockImplementation((...args) =>
      JSON.stringify(args[1]).includes('"waypoints"')
        ? Promise.reject(new Error('transient'))
        : findOneAndUpdate(...args))
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed', waypoints: [waypoint] })
    expect(res.status).toBe(500)
    const trip = await Trip.findById(tripId).lean()
    expect(trip).toMatchObject({ title: 'Enchantments' })
    expect(trip?.waypoints).toBeUndefined()
  })

  it('reads the trip once and writes it once, returning the stored result', async () => {
    const reads = vi.spyOn(Trip.collection, 'findOne')
    const writes = vi.spyOn(Trip.collection, 'findOneAndUpdate')
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed', planStages: { weather: { checked: true } } })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ title: 'Renamed', planStages: { weather: { checked: true } }, ownerName: 'Test Owner' })
    expect([reads.mock.calls.length, writes.mock.calls.length]).toEqual([1, 1])
  })

  it('returns the trip’s loadout populated, as GET does', async () => {
    const loadout = await Loadout.create({ name: 'Summer kit', ownerSub: USERS.owner.sub })
    await Trip.updateOne({ _id: tripId }, { loadoutId: loadout._id })
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed' })
    expect(res.status).toBe(200)
    expect(res.body.loadoutId).toMatchObject({ _id: String(loadout._id), name: 'Summer kit' })
    expect(res.body.loadoutId).toEqual((await as.owner.get(`/api/trips/${tripId}`)).body.loadoutId)
  })

  // Regression: a trip deleted between updateTrip's load and its write was
  // reported as a 409 "sharing changed", sending the client to reload it.
  it('404s when the trip is deleted after it was loaded', async () => {
    const findOneAndUpdate = Trip.collection.findOneAndUpdate.bind(Trip.collection)
    vi.spyOn(Trip.collection, 'findOneAndUpdate').mockImplementationOnce(async (...args) => {
      await Trip.deleteOne({ _id: tripId })
      return findOneAndUpdate(...args)
    })
    const res = await as.editor.put(`/api/trips/${tripId}`).send({ title: 'Renamed' })
    expect(res.status).toBe(404)
  })

  it('accepts a body echoing the whole trip back, ignoring its _id, __v and timestamps', async () => {
    const { body: trip } = await as.owner.get(`/api/trips/${tripId}`)
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ ...trip, sharedWith: undefined, title: 'Renamed' })
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ _id: tripId, title: 'Renamed' })
  })
})

describe('trip updates racing a party change', () => {
  afterEach(() => vi.restoreAllMocks())

  const joiner = { sub: USERS.stranger.sub, role: 'edit' }
  const partyOf = async () => (await Trip.findById(tripId).lean())?.sharedWith

  // Lands an invite accept (the same $push as notifications.ts) between
  // updateTrip loading the trip and writing it.
  function acceptInviteMidUpdate() {
    const findOneAndUpdate = Trip.collection.findOneAndUpdate.bind(Trip.collection)
    vi.spyOn(Trip.collection, 'findOneAndUpdate').mockImplementationOnce(async (...args) => {
      await Trip.updateOne({ _id: args[0]._id }, { $push: { sharedWith: joiner } })
      return findOneAndUpdate(...args)
    })
  }

  it('lets the owner rewrite the party when nothing changed underneath', async () => {
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ sharedWith: [{ sub: USERS.editor.sub, role: 'edit' }] })
    expect(res.status).toBe(200)
    expect(await partyOf()).toEqual([{ sub: USERS.editor.sub, role: 'edit' }])
  })

  // Regression: the owner's stale sharedWith array overwrote a member who
  // joined after the trip was loaded, silently revoking their access.
  it('409s an owner party rewrite instead of dropping someone who just joined', async () => {
    acceptInviteMidUpdate()
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed', sharedWith: [{ sub: USERS.editor.sub, role: 'edit' }] })
    expect(res.status).toBe(409)
    const trip = await Trip.findById(tripId).lean()
    expect(trip?.title).toBe('Enchantments')
    expect(trip?.sharedWith).toEqual([
      { sub: USERS.editor.sub, role: 'edit' }, { sub: USERS.viewer.sub, role: 'read' }, joiner,
    ])
  })

  it('still applies an update that leaves the party alone', async () => {
    acceptInviteMidUpdate()
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed' })
    expect(res.status).toBe(200)
    expect(res.body.title).toBe('Renamed')
    expect(await partyOf()).toContainEqual(joiner)
  })
})

// Regression: the single write skipped save()'s minimize, so empty objects were
// stored as `{}` instead of leaving the field unset.
describe('trip updates with empty objects', () => {
  const rawTrip = () => Trip.collection.findOne({ _id: new Types.ObjectId(tripId) })

  beforeEach(async () => {
    await Trip.collection.updateOne({ _id: new Types.ObjectId(tripId) }, { $unset: { planStages: 1 } })
  })

  it('does not store the planStages default on a trip saved without one', async () => {
    expect((await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed' })).status).toBe(200)
    const trip = await rawTrip()
    expect(trip?.title).toBe('Renamed')
    expect(trip).not.toHaveProperty('planStages')
  })

  it('patches a stage onto a trip saved without planStages', async () => {
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ planStages: { weather: { checked: true } } })
    expect(res.status).toBe(200)
    expect((await rawTrip())?.planStages).toEqual({ weather: { checked: true } })
  })

  it('unsets gpxPlanned when it is cleared to an empty object', async () => {
    await as.owner.put(`/api/trips/${tripId}`).send({ gpxPlanned: { name: 'Core', points: [[47.5, -120.8]] } })
    expect((await as.owner.put(`/api/trips/${tripId}`).send({ gpxPlanned: { meta: {} } })).status).toBe(200)
    expect(await rawTrip()).not.toHaveProperty('gpxPlanned')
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
