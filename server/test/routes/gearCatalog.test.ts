import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { GearProduct } from '../../src/models/GearProduct'
import { UserProfile } from '../../src/models/UserProfile'
import { webSearchResponse } from '../anthropic'
import { authed, setupTestDb, tokenFor } from '../helpers'
import { clientsFor, USERS } from '../fixtures'

const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))

setupTestDb()

const app = createApp()
const as = clientsFor(app)
const ADMIN = { sub: 'admin-sub', name: 'Test Admin', email: 'admin@larchbound.test' }
const admin = authed(app, tokenFor(ADMIN.sub, ADMIN.name, ADMIN.email))

const MARIPOSA = {
  brand: 'Gossamer Gear', name: 'Mariposa 60', category: 'pack',
  variants: [{ label: 'Small', weightGrams: 918 }, { label: 'Medium', weightGrams: 938 }],
}

beforeEach(async () => {
  await UserProfile.insertMany([...Object.values(USERS), { ...ADMIN, role: 'admin' }])
})

const addProduct = (product: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  as.owner.post('/api/gear/catalog').send({ product, ...extra })

describe('adding to the catalog', () => {
  it('adds a product as unverified, with ids on its sizes', async () => {
    const res = await addProduct(MARIPOSA)
    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ ...MARIPOSA, status: 'unverified', source: 'user', createdBySub: USERS.owner.sub })
    expect(res.body.variants.every((v: { _id?: string }) => typeof v._id === 'string')).toBe(true)
  })

  it('409s a near-duplicate unless the person confirms, and always 409s an exact one', async () => {
    const { body: existing } = await addProduct({ brand: 'Gossamer Gear', name: 'Mariposa', category: 'pack' })

    const near = await addProduct(MARIPOSA)
    expect(near.status).toBe(409)
    expect(near.body.duplicates.map((d: { _id: string }) => d._id)).toEqual([existing._id])
    expect((await addProduct(MARIPOSA, { allowNearDuplicates: true })).status).toBe(201)

    const exact = await addProduct({ ...MARIPOSA, brand: 'GossamerGear', name: 'mariposa-60' }, { allowNearDuplicates: true })
    expect(exact.status).toBe(409)
  })

  it('400s a product without a known category', async () => {
    expect((await addProduct({ ...MARIPOSA, category: 'backpacks' })).status).toBe(400)
  })
})

describe('searching the catalog', () => {
  beforeEach(async () => {
    await addProduct(MARIPOSA)
    const { body: gorilla } = await addProduct({ brand: 'Gossamer Gear', name: 'Gorilla 50', category: 'pack' })
    await GearProduct.updateOne({ _id: gorilla._id }, { status: 'verified' })
  })

  const search = async (q: string) => (await as.viewer.get(`/api/gear/catalog?q=${encodeURIComponent(q)}`)).body.map((p: { name: string }) => p.name)

  it('matches every word against brand and name, verified first', async () => {
    expect(await search('mariposa')).toEqual(['Mariposa 60'])
    expect(await search('gossamer gear 60')).toEqual(['Mariposa 60'])
    expect(await search('gossamer')).toEqual(['Gorilla 50', 'Mariposa 60'])
  })

  it('returns nothing for an empty query, and lists by status for the review queue', async () => {
    expect(await search('  ')).toEqual([])
    const unverified = await as.viewer.get('/api/gear/catalog?status=unverified')
    expect(unverified.body.map((p: { name: string }) => p.name)).toEqual(['Mariposa 60'])
  })
})

describe('AI lookup', () => {
  beforeEach(() => {
    vi.stubEnv('AI_FEATURES_ENABLED', 'true')
    create.mockReset()
  })

  it('pre-fills from the model and lists look-alikes already in the catalog', async () => {
    const { body: existing } = await addProduct({ brand: 'Gossamer Gear', name: 'Mariposa', category: 'pack' })
    create.mockResolvedValue(webSearchResponse(JSON.stringify({ ...MARIPOSA, confidence: 'high' })))

    const res = await as.viewer.post('/api/gear/catalog/lookup').send({ query: 'mariposa 60' })

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ product: MARIPOSA, confidence: 'high' })
    expect(res.body.duplicates.map((d: { _id: string }) => d._id)).toEqual([existing._id])
    expect((await as.viewer.get('/api/ai-usage')).body.used).toBe(1)
  })

  it('400s an empty query without spending quota', async () => {
    expect((await as.viewer.post('/api/gear/catalog/lookup').send({ query: ' ' })).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })
})

describe('suggestions and admin review', () => {
  let productId: string
  let sizeIds: string[]
  beforeEach(async () => {
    const { body } = await addProduct(MARIPOSA)
    productId = body._id
    sizeIds = body.variants.map((v: { _id: string }) => v._id)
  })

  const suggest = (changes: Record<string, unknown>) =>
    as.viewer.post(`/api/gear/catalog/${productId}/suggestions`).send({ changes, note: 'Weighed mine' })

  it('applies an approved suggestion for everyone, keeping the size ids owned items point at', async () => {
    const { body: suggestion } = await suggest({ variants: [{ id: sizeIds[0], label: 'Small', weightGrams: 905 }, { id: sizeIds[1], label: 'Medium', weightGrams: 938 }] })
    expect(suggestion).toMatchObject({ status: 'pending', sub: USERS.viewer.sub, note: 'Weighed mine' })

    const queue = await admin.get('/api/gear/suggestions')
    expect(queue.body).toHaveLength(1)
    expect(queue.body[0].product.name).toBe('Mariposa 60')

    const approved = await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)
    expect(approved.status).toBe(200)
    expect(approved.body.variants.map((v: { _id: string; weightGrams: number }) => [v._id, v.weightGrams]))
      .toEqual([[sizeIds[0], 905], [sizeIds[1], 938]])
    expect((await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)).status).toBe(404)
    expect((await admin.get('/api/gear/suggestions')).body).toEqual([])
  })

  it('rejects a suggestion without touching the product', async () => {
    const { body: suggestion } = await suggest({ name: 'Mariposa 600' })
    const rejected = await admin.post(`/api/gear/suggestions/${suggestion._id}/reject`).send({ note: 'Typo' })
    expect(rejected.body).toMatchObject({ status: 'rejected', reviewedBySub: ADMIN.sub, reviewNote: 'Typo' })
    expect((await GearProduct.findById(productId).lean())?.name).toBe('Mariposa 60')
  })

  it('lets an admin edit and verify a product directly, renaming its search key', async () => {
    const res = await admin.patch(`/api/gear/catalog/${productId}`).send({ status: 'verified', changes: { name: 'Mariposa 60 (2024)' } })
    expect(res.body).toMatchObject({ status: 'verified', name: 'Mariposa 60 (2024)', searchKey: 'gossamergear mariposa 60 2024' })
  })

  it('keeps review to admins, and 404s a suggestion for a missing product', async () => {
    const { body: suggestion } = await suggest({ weightGrams: 900 })
    expect((await as.owner.get('/api/gear/suggestions')).status).toBe(403)
    expect((await as.owner.post(`/api/gear/suggestions/${suggestion._id}/approve`)).status).toBe(403)
    expect((await as.owner.patch(`/api/gear/catalog/${productId}`).send({ status: 'verified' })).status).toBe(403)

    await GearProduct.deleteOne({ _id: productId })
    expect((await suggest({ weightGrams: 900 })).status).toBe(404)
  })
})
