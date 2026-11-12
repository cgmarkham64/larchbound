import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Migration } from '../../src/models/Migration'
import { PlanFood } from '../../src/models/PlanFood'
import { Trip } from '../../src/models/Trip'
import { migrateAllLegacyFood } from '../../src/services/planFoodService'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, tripBody, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)
const ownerFood = { meals: [{ name: 'Oats' }], targets: { kcal: 3000 } }

let tripId: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip()
})

const foodUrl = () => `/api/trips/${tripId}/food`
const foodRows = () => PlanFood.find({ tripId }).lean()

describe('per-person food', () => {
  it('starts empty, saves, and is private to each caller — viewers included', async () => {
    expect((await as.viewer.get(foodUrl())).body).toEqual({ food: null })
    await as.owner.put(foodUrl()).send({ food: ownerFood })
    const viewerSave = await as.viewer.put(foodUrl()).send({ food: { meals: [{ name: 'Ramen' }] } })
    expect(viewerSave.status).toBe(200)

    expect((await as.owner.get(foodUrl())).body).toEqual({ food: ownerFood })
    expect((await as.viewer.get(foodUrl())).body).toEqual({ food: { meals: [{ name: 'Ramen' }] } })
    expect((await as.editor.get(foodUrl())).body).toEqual({ food: null })
  })

  it('never shows personal food on the trip itself', async () => {
    await as.owner.put(foodUrl()).send({ food: ownerFood })
    expect((await as.editor.get(`/api/trips/${tripId}`)).body.planStages?.food).toBeUndefined()
  })

  it('403s a stranger and 400s a non-object food', async () => {
    expect((await as.stranger.get(foodUrl())).status).toBe(403)
    expect((await as.stranger.put(foodUrl()).send({ food: ownerFood })).status).toBe(403)
    expect((await as.owner.put(foodUrl()).send({ food: [ownerFood] })).status).toBe(400)
  })
})

describe('food cleanup', () => {
  beforeEach(async () => {
    await Promise.all([as.owner, as.editor, as.viewer].map((c) => c.put(foodUrl()).send({ food: ownerFood })))
  })

  const subsWithFood = async () => (await foodRows()).map((r) => r.sub).sort()

  it('removes everyone’s food when the trip is deleted', async () => {
    await as.owner.delete(`/api/trips/${tripId}`)
    expect(await foodRows()).toEqual([])
  })

  it('removes a member’s food when they leave', async () => {
    expect((await as.viewer.delete(`/api/trips/${tripId}/leave`)).status).toBe(204)
    expect(await subsWithFood()).toEqual([USERS.editor.sub, USERS.owner.sub])
  })

  it('removes a member’s food when the owner removes them', async () => {
    expect((await as.owner.delete(`/api/trips/${tripId}/share/${USERS.editor.sub}`)).status).toBe(204)
    expect(await subsWithFood()).toEqual([USERS.owner.sub, USERS.viewer.sub])
  })
})

describe('migrateAllLegacyFood', () => {
  // Written through the driver: the route layer would strip these keys.
  async function insertLegacyTrip(food: Record<string, unknown>) {
    const { insertedId } = await Trip.collection.insertOne({
      ...tripBody, ownerSub: USERS.owner.sub, sharedWith: [], planStages: { route: { name: 'R' }, food },
    })
    return insertedId
  }

  it('moves trip-level meals into the owner’s PlanFood, keeps shared keys, and marks itself done', async () => {
    const legacyId = await insertLegacyTrip({ bearCanNeed: 'required', ...ownerFood })
    expect(await migrateAllLegacyFood()).toBe(1)

    const trip = await Trip.collection.findOne({ _id: legacyId })
    expect(trip?.planStages).toEqual({ route: { name: 'R' }, food: { bearCanNeed: 'required' } })
    const row = await PlanFood.findOne({ tripId: legacyId, sub: USERS.owner.sub }).lean()
    expect(row?.data).toEqual(ownerFood)
    expect(await Migration.countDocuments()).toBe(1)
  })

  it('never overwrites food the owner already saved per-person', async () => {
    const legacyId = await insertLegacyTrip(ownerFood)
    await PlanFood.create({ tripId: legacyId, sub: USERS.owner.sub, data: { meals: [{ name: 'Newer' }] } })
    await migrateAllLegacyFood()
    expect((await PlanFood.findOne({ tripId: legacyId }).lean())?.data).toEqual({ meals: [{ name: 'Newer' }] })
  })

  it('is a no-op on the second run', async () => {
    await migrateAllLegacyFood()
    const laterId = await insertLegacyTrip(ownerFood)
    expect(await migrateAllLegacyFood()).toBe(0)
    expect((await Trip.collection.findOne({ _id: laterId }))?.planStages.food).toEqual(ownerFood)
  })

  it('leaves trips without personal food alone', async () => {
    await Trip.collection.insertOne({ ...tripBody, ownerSub: USERS.owner.sub, sharedWith: [], planStages: { food: { bearCanNeed: 'no' } } })
    expect(await migrateAllLegacyFood()).toBe(0)
    expect(await PlanFood.countDocuments()).toBe(0)
  })
})

describe('trip targets vs. account defaults', () => {
  const upcoming = { startDate: '2099-07-01', endDate: '2099-07-04', status: 'planning' }
  const targets = { calories: '4200', protein: '150' }
  const saveTargets = (id: string, t: Record<string, string>) =>
    as.owner.put(`/api/trips/${id}/food`).send({ food: { meals: [], targets: t } })
  const tripTargets = async () => (await as.owner.get('/api/food/trip-targets')).body.trips

  let upcomingId: string
  beforeEach(async () => {
    upcomingId = await seedSharedTrip({ ...upcoming, title: 'Wonderland' })
  })

  it('lists only upcoming trips where the caller saved targets', async () => {
    const pastId = await seedSharedTrip({ title: 'Past', status: 'planning' }) // tripBody's dates are behind us
    const doneId = await seedSharedTrip({ ...upcoming, title: 'Done', status: 'complete' })
    await Promise.all([upcomingId, pastId, doneId].map((id) => saveTargets(id, targets)))
    await seedSharedTrip({ ...upcoming, title: 'No food' })

    expect(await tripTargets()).toEqual([
      { tripId: upcomingId, title: 'Wonderland', startDate: '2099-07-01T00:00:00.000Z', targets },
    ])
    expect((await as.editor.get('/api/food/trip-targets')).body.trips).toEqual([])
  })

  it('resets only the named targets, and only for the caller', async () => {
    await saveTargets(upcomingId, targets)
    await as.editor.put(`/api/trips/${upcomingId}/food`).send({ food: { targets } })

    const res = await as.owner.post('/api/food/trip-targets/reset').send({ tripIds: [upcomingId], fields: ['calories'] })
    expect(res.status).toBe(204)
    expect((await as.owner.get(`/api/trips/${upcomingId}/food`)).body.food).toEqual({ meals: [], targets: { protein: '150' } })
    expect((await as.editor.get(`/api/trips/${upcomingId}/food`)).body.food).toEqual({ targets })
  })

  it('400s a bad reset body', async () => {
    const reset = (body: object) => as.owner.post('/api/food/trip-targets/reset').send(body)
    expect((await reset({ tripIds: [], fields: ['calories'] })).status).toBe(400)
    expect((await reset({ tripIds: ['nope'], fields: ['calories'] })).status).toBe(400)
    expect((await reset({ tripIds: [upcomingId], fields: ['sodium'] })).status).toBe(400)
  })
})
