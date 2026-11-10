import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../src/app'
import { GearProduct } from '../../src/models/GearProduct'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles, USERS } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

let productId: string
let mediumId: string
beforeEach(async () => {
  await seedProfiles()
  const { body } = await as.editor.post('/api/gear/catalog').send({
    product: {
      brand: 'Durston', name: 'X-Mid 2', category: 'shelter',
      variants: [{ label: 'Solid', weightGrams: 1130 }, { label: 'Mesh', weightGrams: 1110 }],
    },
  })
  productId = body._id
  mediumId = body.variants[1]._id
})

const addMine = (item: Record<string, unknown>) => as.owner.post('/api/gear-items').send(item)

describe('closet items from the catalog', () => {
  it('resolves name, brand and weight from the size owned', async () => {
    const res = await addMine({ productId, variantId: mediumId, color: 'Spruce green' })
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ ownerSub: USERS.owner.sub, color: 'Spruce green', defaultUse: 'carried', retired: false })
    expect(res.body.product.name).toBe('X-Mid 2')
    expect(res.body.resolved).toEqual({
      name: 'X-Mid 2', brand: 'Durston', category: 'shelter', weightGrams: 1110, catalogWeightGrams: 1110, modified: false,
    })
  })

  it('400s a missing or foreign size and an unknown product', async () => {
    expect((await addMine({ productId })).body.error).toBe('Pick a size')
    expect((await addMine({ productId, variantId: productId })).body.error).toBe('Unknown size for this product')
    expect((await addMine({ productId: mediumId, variantId: mediumId })).body.error).toBe('Unknown catalog product')
  })

  it('shows the owner their own weight while the catalog keeps everyone else’s', async () => {
    const { body: item } = await addMine({ productId, variantId: mediumId })
    const trimmed = await as.owner.put(`/api/gear-items/${item._id}`).send({ overrides: { weightGrams: 1050 } })
    expect(trimmed.body.resolved).toMatchObject({ weightGrams: 1050, catalogWeightGrams: 1110, modified: true })
    expect((await GearProduct.findById(productId).lean())?.variants[1].weightGrams).toBe(1110)

    const reverted = await as.owner.put(`/api/gear-items/${item._id}`).send({ overrides: {} })
    expect(reverted.body.resolved).toMatchObject({ weightGrams: 1110, modified: false })
  })

  it('follows approved catalog corrections for the size it owns', async () => {
    const { body: item } = await addMine({ productId, variantId: mediumId })
    await GearProduct.updateOne({ _id: productId, 'variants._id': mediumId }, { $set: { 'variants.$.weightGrams': 1095 } })
    expect((await as.owner.get(`/api/gear-items/${item._id}`)).body.resolved.weightGrams).toBe(1095)
  })
})

describe('homemade items', () => {
  it('needs a name and category, and stays private', async () => {
    expect((await addMine({ overrides: { name: 'First aid kit' } })).status).toBe(400)
    const res = await addMine({ overrides: { name: 'First aid kit', category: 'first-aid', weightGrams: 140 } })
    expect(res.body.product).toBeNull()
    expect(res.body.resolved).toMatchObject({ name: 'First aid kit', brand: null, category: 'first-aid', weightGrams: 140, modified: false })
    expect(await GearProduct.countDocuments({ name: 'First aid kit' })).toBe(0)
  })

  it('400s a size on a homemade item', async () => {
    const res = await addMine({ overrides: { name: 'Quilt', category: 'sleep' }, variantId: mediumId })
    expect(res.body.error).toBe('This product has no sizes')
  })
})

describe('owning and editing', () => {
  let itemId: string
  beforeEach(async () => {
    itemId = (await addMine({ productId, variantId: mediumId, notes: 'Seam-sealed', purchaseDate: '2025-05-01' })).body._id
  })

  it('lists and reads only the caller’s own items', async () => {
    expect((await as.owner.get('/api/gear-items')).body).toHaveLength(1)
    expect((await as.editor.get('/api/gear-items')).body).toEqual([])
    expect((await as.editor.get(`/api/gear-items/${itemId}`)).status).toBe(404)
    expect((await as.editor.put(`/api/gear-items/${itemId}`).send({ retired: true })).status).toBe(404)
    expect((await as.editor.delete(`/api/gear-items/${itemId}`)).status).toBe(404)
  })

  it('clears optional fields with null, retires, and changes size', async () => {
    const res = await as.owner.put(`/api/gear-items/${itemId}`).send({ notes: null, retired: true, defaultUse: 'worn' })
    expect(res.body.notes).toBeUndefined()
    expect(res.body).toMatchObject({ retired: true, defaultUse: 'worn', purchaseDate: '2025-05-01T00:00:00.000Z' })

    const { body: product } = await as.owner.get(`/api/gear-items/${itemId}`)
    const solidId = product.product.variants[0]._id
    expect((await as.owner.put(`/api/gear-items/${itemId}`).send({ variantId: solidId })).body.resolved.weightGrams).toBe(1130)
  })

  it('400s a bad use, date or id', async () => {
    expect((await as.owner.put(`/api/gear-items/${itemId}`).send({ defaultUse: 'dragged' })).status).toBe(400)
    expect((await as.owner.put(`/api/gear-items/${itemId}`).send({ purchaseDate: 'soon' })).status).toBe(400)
    expect((await as.owner.get('/api/gear-items/not-an-id')).status).toBe(400)
  })

  it('deletes', async () => {
    expect((await as.owner.delete(`/api/gear-items/${itemId}`)).status).toBe(204)
    expect((await as.owner.get(`/api/gear-items/${itemId}`)).status).toBe(404)
  })
})
