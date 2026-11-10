import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { Loadout } from '../../src/models/Loadout'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

let tent: string
let quilt: string
let editorsTent: string
beforeEach(async () => {
  await seedProfiles()
  const homemade = (name: string, category: string) => ({ overrides: { name, category, weightGrams: 500 } })
  tent = (await as.owner.post('/api/gear-items').send(homemade('Tarp', 'shelter'))).body._id
  quilt = (await as.owner.post('/api/gear-items').send(homemade('Quilt', 'sleep'))).body._id
  editorsTent = (await as.editor.post('/api/gear-items').send(homemade('Tent', 'shelter'))).body._id
})

const createLoadout = (body: Record<string, unknown>) => as.owner.post('/api/loadouts').send(body)
const defaults = async () => (await Loadout.find({ ownerSub: USERS.owner.sub, isDefault: true }).lean()).map((l) => l.name)

describe('loadouts', () => {
  it('creates one from closet items, and makes a person’s first loadout their default', async () => {
    const res = await createLoadout({ name: 'Summer Sierra', items: [{ gearItemId: tent, use: 'carried' }, { gearItemId: quilt, qty: 2, use: 'carried' }] })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ name: 'Summer Sierra', isDefault: true, ownerSub: USERS.owner.sub })
    expect(res.body.items).toEqual([{ gearItemId: tent, qty: 1, use: 'carried' }, { gearItemId: quilt, qty: 2, use: 'carried' }])
    expect((await createLoadout({ name: 'Day hike' })).body.isDefault).toBe(false)
  })

  it('keeps exactly one default as it moves between loadouts', async () => {
    await createLoadout({ name: 'Summer Sierra' })
    const { body: shoulder } = await createLoadout({ name: 'Shoulder season' })
    await as.owner.put(`/api/loadouts/${shoulder._id}`).send({ isDefault: true })
    expect(await defaults()).toEqual(['Shoulder season'])

    await createLoadout({ name: 'Winter', isDefault: true })
    expect(await defaults()).toEqual(['Winter'])
    await as.owner.put(`/api/loadouts/${shoulder._id}`).send({ isDefault: false })
    expect(await defaults()).toEqual(['Winter'])
  })

  it('renames, clears the description and replaces items', async () => {
    const { body } = await createLoadout({ name: 'Kit', description: 'Fast and light', items: [{ gearItemId: tent, use: 'carried' }] })
    const res = await as.owner.put(`/api/loadouts/${body._id}`).send({ name: 'Fast kit', description: '', items: [{ gearItemId: quilt, use: 'worn' }] })
    expect(res.body).toMatchObject({ name: 'Fast kit', items: [{ gearItemId: quilt, qty: 1, use: 'worn' }] })
    expect(res.body.description).toBeUndefined()
  })

  it('only holds the caller’s own gear, each item once', async () => {
    expect((await createLoadout({ name: 'Borrowed', items: [{ gearItemId: editorsTent, use: 'carried' }] })).status).toBe(400)
    const twice = await createLoadout({ name: 'Twice', items: [{ gearItemId: tent, use: 'carried' }, { gearItemId: tent, use: 'worn' }] })
    expect(twice.body.error).toBe('Each item can appear once')
    expect((await createLoadout({ name: 'Bad qty', items: [{ gearItemId: tent, qty: 0, use: 'carried' }] })).status).toBe(400)
    expect((await createLoadout({ name: '' })).status).toBe(400)
  })

  it('is private to its owner', async () => {
    const { body } = await createLoadout({ name: 'Mine' })
    expect((await as.editor.get('/api/loadouts')).body).toEqual([])
    expect((await as.editor.get(`/api/loadouts/${body._id}`)).status).toBe(404)
    expect((await as.editor.put(`/api/loadouts/${body._id}`).send({ name: 'Taken' })).status).toBe(404)
    expect((await as.editor.delete(`/api/loadouts/${body._id}`)).status).toBe(404)
    expect((await as.owner.delete(`/api/loadouts/${body._id}`)).status).toBe(204)
    expect((await as.owner.get('/api/loadouts')).body).toEqual([])
  })

  it('drops a closet item from every loadout when it’s deleted', async () => {
    const both = [{ gearItemId: tent, use: 'carried' }, { gearItemId: quilt, use: 'carried' }]
    await createLoadout({ name: 'A', items: both })
    await createLoadout({ name: 'B', items: both })
    await as.owner.delete(`/api/gear-items/${tent}`)
    const items = (await as.owner.get('/api/loadouts')).body.map((l: { items: Array<{ gearItemId: string }> }) => l.items.map((i) => i.gearItemId))
    expect(items).toEqual([[quilt], [quilt]])
  })
})
