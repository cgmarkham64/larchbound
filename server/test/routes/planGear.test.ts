import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Loadout } from '../../src/models/Loadout'
import { PlanGear } from '../../src/models/PlanGear'
import { Trip } from '../../src/models/Trip'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, seedSharedTrip, tripBody, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

let tripId: string
let tarp: string
let puffy: string
let canister: string
let summer: string
beforeEach(async () => {
  await seedProfiles()
  tripId = await seedSharedTrip({ status: 'planning' })
  const homemade = (name: string, category: string, weightGrams: number) => ({ overrides: { name, category, weightGrams } })
  tarp = (await as.owner.post('/api/gear-items').send(homemade('Tarp', 'shelter', 400))).body._id
  puffy = (await as.owner.post('/api/gear-items').send(homemade('Puffy', 'clothing', 300))).body._id
  const { body: product } = await as.owner.post('/api/gear/catalog').send({
    product: { brand: 'BearVault', name: 'BV500', category: 'food-storage', weightGrams: 1160, sidedness: 'hard' },
  })
  canister = (await as.owner.post('/api/gear-items').send({ productId: product._id })).body._id
  summer = (await as.owner.post('/api/loadouts').send({
    name: 'Summer', items: [{ gearItemId: tarp, use: 'carried' }, { gearItemId: puffy, use: 'worn' }],
  })).body._id
})

const gearUrl = (id = tripId) => `/api/trips/${id}/gear`
const itemsOf = (gear: { items: Array<Record<string, unknown>> }) =>
  gear.items.map(({ name, weightGrams, qty, use, addedForTrip, leftHome }) => ({ name, weightGrams, qty, use, addedForTrip, leftHome }))

describe('opening the Gear stage', () => {
  it('copies the default loadout in the first time, and freezes its weights', async () => {
    const { body } = await as.owner.get(gearUrl())
    expect(body.gear).toMatchObject({ sourceLoadoutId: summer, sourceLoadoutName: 'Summer' })
    expect(itemsOf(body.gear)).toEqual([
      { name: 'Tarp', weightGrams: 400, qty: 1, use: 'carried', addedForTrip: false, leftHome: false },
      { name: 'Puffy', weightGrams: 300, qty: 1, use: 'worn', addedForTrip: false, leftHome: false },
    ])

    await as.owner.put(`/api/gear-items/${tarp}`).send({ overrides: { name: 'Tarp', category: 'shelter', weightGrams: 350 } })
    expect((await as.owner.get(gearUrl())).body.gear.items[0].weightGrams).toBe(400)
  })

  it('copies nothing on a complete trip, or for someone with no loadout', async () => {
    const pastTrip = await seedSharedTrip({ status: 'complete' })
    expect((await as.owner.get(gearUrl(pastTrip))).body).toEqual({ gear: null })
    expect((await as.editor.get(gearUrl())).body).toEqual({ gear: null })
    expect(await PlanGear.countDocuments()).toBe(0)
  })

  it('marks the automatic copy unreviewed until its owner opens it, or changes it', async () => {
    expect((await as.owner.get(gearUrl())).body.gear.reviewed).toBe(false)
    expect((await as.owner.post(`${gearUrl()}/reviewed`)).status).toBe(204)
    expect((await as.owner.get(gearUrl())).body.gear.reviewed).toBe(true)
    expect((await as.editor.post(`${gearUrl()}/reviewed`)).status).toBe(404)

    await as.viewer.put(gearUrl()).send({ items: [] })
    expect((await as.viewer.get(gearUrl())).body.gear.reviewed).toBe(true)
  })

  it('copies once when two first opens race', async () => {
    await Promise.all([as.owner.get(gearUrl()), as.owner.get(gearUrl())])
    expect(await PlanGear.countDocuments({ tripId, sub: USERS.owner.sub })).toBe(1)
  })

  it('403s a stranger', async () => {
    expect((await as.stranger.get(gearUrl())).status).toBe(403)
    expect((await as.stranger.put(gearUrl()).send({ items: [] })).status).toBe(403)
  })
})

describe('changing a pack', () => {
  beforeEach(() => as.owner.get(gearUrl()))

  it('adds closet items for this trip and leaves loadout items home, without touching the loadout', async () => {
    const res = await as.owner.put(gearUrl()).send({ items: [
      { gearItemId: tarp, use: 'carried', leftHome: true },
      { gearItemId: puffy, use: 'carried', qty: 2 },
      { gearItemId: canister, use: 'carried', name: 'Spoofed', weightGrams: 1 },
    ] })
    expect(res.status).toBe(200)
    expect(itemsOf(res.body.gear)).toEqual([
      { name: 'Tarp', weightGrams: 400, qty: 1, use: 'carried', addedForTrip: false, leftHome: true },
      { name: 'Puffy', weightGrams: 300, qty: 2, use: 'carried', addedForTrip: false, leftHome: false },
      { name: 'BV500', weightGrams: 1160, qty: 1, use: 'carried', addedForTrip: true, leftHome: false },
    ])
    expect(res.body.gear.items[2]).toMatchObject({ brand: 'BearVault', category: 'food-storage', sidedness: 'hard' })
    expect((await Loadout.findById(summer).lean())?.items).toHaveLength(2)
  })

  it('400s someone else’s closet item and a malformed list', async () => {
    const { body: theirs } = await as.editor.post('/api/gear-items').send({ overrides: { name: 'Tent', category: 'shelter' } })
    expect((await as.owner.put(gearUrl()).send({ items: [{ gearItemId: theirs._id, use: 'carried' }] })).status).toBe(400)
    expect((await as.owner.put(gearUrl()).send({ items: [{ gearItemId: tarp, use: 'thrown' }] })).status).toBe(400)
    expect((await as.owner.put(gearUrl()).send({ items: [{ gearItemId: tarp, use: 'carried', leftHome: 'yes' }] })).status).toBe(400)
  })

  it('swaps in a fresh copy of another loadout', async () => {
    const { body: winter } = await as.owner.post('/api/loadouts').send({ name: 'Winter', items: [{ gearItemId: canister, use: 'carried' }] })
    const res = await as.owner.post(`${gearUrl()}/loadout`).send({ loadoutId: winter._id })
    expect(res.body.gear).toMatchObject({ sourceLoadoutName: 'Winter' })
    expect(res.body.gear.items.map((i: { name: string }) => i.name)).toEqual(['BV500'])
  })

  it('brings in what’s already shared as group gear left home, so it isn’t counted twice', async () => {
    await as.owner.put(`/api/trips/${tripId}`).send({ planStages: { gear: { groupItems: [
      { id: 'tarp', name: 'Tarp', category: 'shelter', weightGrams: 400, qty: 1, carriedBySub: USERS.owner.sub, gearItemId: tarp },
    ] } } })
    const res = await as.owner.post(`${gearUrl()}/loadout`).send({ loadoutId: summer })
    expect(itemsOf(res.body.gear).find((i) => i.name === 'Tarp')).toMatchObject({ leftHome: true })
    const party = await as.owner.get(`${gearUrl()}/party`)
    expect(party.body.members[0]).toMatchObject({ baseGrams: 0, groupGrams: 400 })
  })

  it('404s someone else’s loadout', async () => {
    const { body: theirs } = await as.editor.post('/api/loadouts').send({ name: 'Theirs' })
    expect((await as.owner.post(`${gearUrl()}/loadout`).send({ loadoutId: theirs._id })).status).toBe(404)
  })
})

describe('water carried', () => {
  const waterUrl = () => `${gearUrl()}/water`

  it('starts every pack at 2 L, saves the most water someone carries, keeps it across a loadout swap, and counts it in party totals', async () => {
    expect((await as.owner.get(gearUrl())).body.gear.waterLiters).toBe(2)
    const res = await as.owner.put(waterUrl()).send({ liters: 2.5 })
    expect(res.status).toBe(200)
    expect(res.body.gear).toMatchObject({ waterLiters: 2.5, reviewed: true })

    const swapped = await as.owner.post(`${gearUrl()}/loadout`).send({ loadoutId: summer })
    expect(swapped.body.gear.waterLiters).toBe(2.5)
    const party = await as.viewer.get(`${gearUrl()}/party`)
    expect(party.body.members[0]).toMatchObject({ waterGrams: 2500 })
  })

  it('400s an amount off the half-liter steps or out of range, and 404s with no pack yet', async () => {
    await as.owner.get(gearUrl())
    for (const liters of [-0.5, 8.5, 1.2, '2', undefined]) {
      expect((await as.owner.put(waterUrl()).send({ liters })).status).toBe(400)
    }
    expect((await as.editor.put(waterUrl()).send({ liters: 1 })).status).toBe(404)
  })

  it('freezes a packed water container’s volume, so capacity can be counted', async () => {
    const { body: product } = await as.owner.post('/api/gear/catalog').send({
      product: { brand: 'CNOC', name: 'Vecto 2L', category: 'water', weightGrams: 80, volumeL: 2 },
    })
    const { body: bladder } = await as.owner.post('/api/gear-items').send({ productId: product._id })
    await as.owner.get(gearUrl())
    const res = await as.owner.put(gearUrl()).send({ items: [{ gearItemId: bladder._id, use: 'carried' }] })
    expect(res.body.gear.items[0]).toMatchObject({ category: 'water', volumeL: 2 })
  })
})

describe('each person’s own pack', () => {
  it('lets viewers pack too, and keeps every pack private', async () => {
    const { body: viewersTent } = await as.viewer.post('/api/gear-items').send({ overrides: { name: 'Tent', category: 'shelter', weightGrams: 900 } })
    const save = await as.viewer.put(gearUrl()).send({ items: [{ gearItemId: viewersTent._id, use: 'carried' }] })
    expect(save.status).toBe(200)
    expect(save.body.gear.sourceLoadoutId).toBeUndefined()

    await as.owner.get(gearUrl())
    expect((await as.viewer.get(gearUrl())).body.gear.items.map((i: { name: string }) => i.name)).toEqual(['Tent'])
    expect((await as.editor.get(gearUrl())).body).toEqual({ gear: null })
  })
})

const groupItem = (overrides: Record<string, unknown> = {}) => ({
  id: 'stove-1', name: 'Stove', category: 'kitchen', weightGrams: 200, qty: 1, carriedBySub: USERS.editor.sub, ...overrides,
})
const saveGroupGear = (client = as.owner, gear: unknown = { groupItems: [groupItem()] }) =>
  client.put(`/api/trips/${tripId}`).send({ planStages: { gear } })
const storedGear = async () => (await Trip.findById(tripId).lean())?.planStages?.gear

describe('group gear', () => {
  it('stores the group list for editors and drops the pre-rebuild fields', async () => {
    expect((await saveGroupGear(as.editor, { groupItems: [groupItem()], selectedCanId: 'old' })).status).toBe(200)
    expect(await storedGear()).toEqual({ groupItems: [groupItem()] })
  })

  it('keeps the conditions tick, and 400s one that isn’t a boolean', async () => {
    await saveGroupGear(as.editor, { groupItems: [], gearAdjusted: true })
    expect(await storedGear()).toEqual({ groupItems: [], gearAdjusted: true })
    expect((await saveGroupGear(as.editor, { groupItems: [], gearAdjusted: 'yes' })).status).toBe(400)
  })

  it('403s a viewer', async () => {
    expect((await saveGroupGear(as.viewer)).status).toBe(403)
  })

  it('treats a carrier who is not on the trip as unassigned', async () => {
    await saveGroupGear(as.owner, { groupItems: [groupItem({ carriedBySub: USERS.stranger.sub })] })
    expect(await storedGear()).toEqual({ groupItems: [groupItem({ carriedBySub: null })] })
  })

  it('checks group gear on a new trip too, where the owner is the only member', async () => {
    const create = (planStages: unknown) => as.owner.post('/api/trips').send({ ...tripBody, planStages })
    const bad = await create({ gear: { groupItems: [groupItem({ weightGrams: -1 })] } })
    expect(bad.body.error).toBe('Group item 0 weight must be a number from 0 to 50000')
    expect((await create({ packing: {} })).body.error).toBe('Unknown plan stage: packing')

    const { body } = await create({ gear: { groupItems: [groupItem()], selectedCanId: 'old' } })
    expect((await Trip.findById(body._id).lean())?.planStages?.gear).toEqual({ groupItems: [groupItem({ carriedBySub: null })] })
  })

  it('unassigns what a member carried when they leave or are removed', async () => {
    await saveGroupGear(as.owner, { groupItems: [
      groupItem(), groupItem({ id: 'pot', carriedBySub: USERS.viewer.sub }), groupItem({ id: 'rope', carriedBySub: USERS.owner.sub }),
    ] })
    await as.owner.delete(`/api/trips/${tripId}/share/${USERS.editor.sub}`)
    await as.viewer.delete(`/api/trips/${tripId}/leave`)
    expect(await storedGear()).toEqual({ groupItems: [
      groupItem({ carriedBySub: null }), groupItem({ id: 'pot', carriedBySub: null }), groupItem({ id: 'rope', carriedBySub: USERS.owner.sub }),
    ] })
  })

  it('leaves a trip with no group gear alone when a member is removed', async () => {
    await as.owner.delete(`/api/trips/${tripId}/share/${USERS.editor.sub}`)
    const stored = await Trip.findById(tripId).lean()
    expect(stored?.planStages?.gear).toBeUndefined()
    expect(stored?.sharedWith.map((e: { sub: string }) => e.sub)).toEqual([USERS.viewer.sub])

    await Trip.collection.updateOne({ _id: stored?._id }, { $unset: { planStages: '' } })
    await as.viewer.delete(`/api/trips/${tripId}/leave`)
    expect(await Trip.collection.findOne({ _id: stored?._id })).not.toHaveProperty('planStages')
  })

  it('400s a bad item or a repeated id', async () => {
    expect((await saveGroupGear(as.owner, { groupItems: [groupItem({ category: 'nutrition' })] })).status).toBe(400)
    expect((await saveGroupGear(as.owner, { groupItems: [groupItem({ name: ' ' })] })).status).toBe(400)
    expect((await saveGroupGear(as.owner, { groupItems: [groupItem({ weightGrams: -1 })] })).status).toBe(400)
    expect((await saveGroupGear(as.owner, { groupItems: [groupItem(), groupItem()] })).status).toBe(400)
  })
})

describe('party totals', () => {
  it('shows each member’s weights, never their items', async () => {
    await as.owner.put(gearUrl()).send({ items: [
      { gearItemId: tarp, use: 'carried', qty: 2 },
      { gearItemId: puffy, use: 'worn' },
      { gearItemId: canister, use: 'carried', leftHome: true },
    ] })
    await as.owner.put(`/api/trips/${tripId}/food`).send({ food: { meals: [
      { n: 1, items: { breakfast: [{ weightOz: 2, qty: 2 }], lunch: [], dinner: [{ weightOz: 6 }], snacks: [] } },
    ] } })
    await saveGroupGear(as.owner, { groupItems: [groupItem(), groupItem({ id: 'pot', weightGrams: 150, carriedBySub: USERS.owner.sub })] })

    const res = await as.viewer.get(`${gearUrl()}/party`)
    expect(res.status).toBe(200)
    expect(res.body.members).toEqual([
      { sub: USERS.owner.sub, name: USERS.owner.name, role: 'owner', hasPack: true, baseGrams: 800, wornGrams: 300, consumableGrams: 0, groupGrams: 150, foodGrams: 283, waterGrams: 2000 },
      { sub: USERS.editor.sub, name: USERS.editor.name, role: 'edit', hasPack: false, baseGrams: 0, wornGrams: 0, consumableGrams: 0, groupGrams: 200, foodGrams: 0, waterGrams: 0 },
      { sub: USERS.viewer.sub, name: USERS.viewer.name, role: 'read', hasPack: false, baseGrams: 0, wornGrams: 0, consumableGrams: 0, groupGrams: 0, foodGrams: 0, waterGrams: 0 },
    ])
  })

  it('403s a stranger', async () => {
    expect((await as.stranger.get(`${gearUrl()}/party`)).status).toBe(403)
  })
})

describe('gear cleanup', () => {
  beforeEach(async () => {
    await Promise.all([as.owner, as.editor, as.viewer].map((c) => c.put(gearUrl()).send({ items: [] })))
  })

  const subsWithGear = async () => (await PlanGear.find({ tripId }).lean()).map((r) => r.sub).sort()

  it('removes everyone’s pack when the trip is deleted', async () => {
    await as.owner.delete(`/api/trips/${tripId}`)
    expect(await subsWithGear()).toEqual([])
  })

  it('removes a member’s pack when they leave', async () => {
    await as.viewer.delete(`/api/trips/${tripId}/leave`)
    expect(await subsWithGear()).toEqual([USERS.editor.sub, USERS.owner.sub])
  })

  it('removes a member’s pack when the owner removes them', async () => {
    await as.owner.delete(`/api/trips/${tripId}/share/${USERS.editor.sub}`)
    expect(await subsWithGear()).toEqual([USERS.owner.sub, USERS.viewer.sub])
  })
})
