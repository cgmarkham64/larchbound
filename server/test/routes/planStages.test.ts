import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Trip } from '../../src/models/Trip'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

let tripId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip({ planStages: { route: { name: 'Original route' }, weather: { city: 'Leavenworth' } } })
})

const stagesOf = async () => (await Trip.findById(tripId).lean())?.planStages

describe('planStages patches', () => {
  it('writes each stage to its own path, so concurrent edits to different stages both land', async () => {
    const [route, permits] = await Promise.all([
      as.owner.put(`/api/trips/${tripId}`).send({ planStages: { route: { name: 'Core Lakes' } } }),
      as.editor.put(`/api/trips/${tripId}`).send({ planStages: { permits: { items: ['core-zone'] } } }),
    ])
    expect([route.status, permits.status]).toEqual([200, 200])
    expect(await stagesOf()).toEqual({
      route: { name: 'Core Lakes' },
      weather: { city: 'Leavenworth' },
      permits: { items: ['core-zone'] },
    })
  })

  it('400s an unknown stage key without writing the valid ones next to it', async () => {
    const res = await as.owner.put(`/api/trips/${tripId}`).send({ title: 'Renamed', planStages: { route: { name: 'X' }, snacks: {} } })
    expect(res.status).toBe(400)
    expect((await stagesOf())?.route).toEqual({ name: 'Original route' })
    expect((await Trip.findById(tripId).lean())?.title).toBe('Enchantments')
  })

  it.each([
    ['a non-object planStages', { planStages: ['route'] }],
    ['a dotted stage key', { planStages: { 'food.meals': [] } }],
    // Regression for 396bc42: trip.set() treats a dotted top-level key as a path.
    ['a dotted top-level key', { 'planStages.food.meals': [{ name: 'Oats' }] }],
    ['a $-operator key', { $set: { ownerSub: 'editor-sub' } }],
  ])('400s %s', async (_case, body) => {
    const res = await as.editor.put(`/api/trips/${tripId}`).send(body)
    expect(res.status).toBe(400)
    expect(await stagesOf()).toEqual({ route: { name: 'Original route' }, weather: { city: 'Leavenworth' } })
  })

  it('strips personal food keys from a shared food patch', async () => {
    const res = await as.editor.put(`/api/trips/${tripId}`).send({
      planStages: { food: { bearCanNeed: 'required', meals: [{ name: 'Oats' }], targets: { kcal: 3000 } } },
    })
    expect(res.status).toBe(200)
    expect((await stagesOf())?.food).toEqual({ bearCanNeed: 'required' })
  })
})
