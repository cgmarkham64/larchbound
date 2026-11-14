import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../src/app'
import { GearProduct } from '../../src/models/GearProduct'
import { Notification } from '../../src/models/Notification'
import { AiUsage } from '../../src/models/AiUsage'
import { ADMIN_CHECK_MONTHLY_LIMIT, ADMIN_CHECK_USAGE_SUB } from '../../src/services/aiUsageService'
import { UserProfile } from '../../src/models/UserProfile'
import { lastUserMessage, webSearchResponse } from '../anthropic'
import { authed, setupTestDb, tokenFor } from '../helpers'
import { clientsFor, USERS } from '../fixtures'

const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create }; beta = { messages: { create } } } }))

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

  it('answers a simultaneous add of the same product with the one that won', async () => {
    const [first, second] = await Promise.all([addProduct(MARIPOSA), as.editor.post('/api/gear/catalog').send({ product: MARIPOSA })])
    const statuses = [first.status, second.status].sort()
    expect(statuses).toEqual([201, 409])
    const [created, refused] = first.status === 201 ? [first, second] : [second, first]
    expect(refused.body.duplicates.map((d: { _id: string }) => d._id)).toEqual([created.body._id])
  })

  it('400s size ids on a new product', async () => {
    const res = await addProduct({ ...MARIPOSA, variants: [{ id: '64b000000000000000000001', label: 'Small' }] })
    expect(res.status).toBe(400)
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

  it('returns nothing for an empty query', async () => {
    expect(await search('  ')).toEqual([])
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
    expect(queue.body[0].suggestedBy).toBe(USERS.viewer.name)

    const approved = await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)
    expect(approved.status).toBe(200)
    expect(approved.body.variants.map((v: { _id: string; weightGrams: number }) => [v._id, v.weightGrams]))
      .toEqual([[sizeIds[0], 905], [sizeIds[1], 938]])
    expect((await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)).status).toBe(404)
    expect((await admin.get('/api/gear/suggestions')).body).toEqual([])
  })

  it('keeps size ids matched by label when a suggestion leaves the ids out', async () => {
    const { body: suggestion } = await suggest({ variants: [{ label: 'small', weightGrams: 905 }, { label: 'Medium' }, { label: 'Large', weightGrams: 960 }] })
    const { body: product } = await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)
    expect(product.variants.slice(0, 2).map((v: { _id: string }) => v._id)).toEqual(sizeIds)
    expect(product.variants).toHaveLength(3)
  })

  it('refuses to remove a size someone owns, and hands the suggestion back', async () => {
    await as.editor.post('/api/gear-items').send({ productId, variantId: sizeIds[0] })
    const { body: suggestion } = await suggest({ variants: [{ id: sizeIds[1], label: 'Medium' }] })

    const res = await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)
    expect(res.status).toBe(400)
    expect((await admin.get('/api/gear/suggestions')).body.map((s: { _id: string }) => s._id)).toEqual([suggestion._id])
    expect((await GearProduct.findById(productId).lean())?.variants).toHaveLength(2)
  })

  it('400s a suggestion carrying another product’s size id', async () => {
    const { body: other } = await addProduct({ brand: 'Osprey', name: 'Exos 58', category: 'pack', variants: [{ label: 'L/XL' }] })
    expect((await suggest({ variants: [{ id: other.variants[0]._id, label: 'Small' }] })).status).toBe(400)
  })

  it('409s an admin rename onto another product’s brand and name', async () => {
    await addProduct({ brand: 'Gossamer Gear', name: 'Gorilla 50', category: 'pack' })
    const res = await admin.patch(`/api/gear/catalog/${productId}`).send({ changes: { name: 'Gorilla 50' } })
    expect(res.status).toBe(409)
    expect(res.body.error).toBe('Another catalog product already has this brand and name')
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

describe('admin review notices', () => {
  const ADMIN_2 = { sub: 'admin-2-sub', name: 'Second Admin', email: 'admin2@larchbound.test' }
  const admin2 = authed(app, tokenFor(ADMIN_2.sub, ADMIN_2.name, ADMIN_2.email))
  beforeEach(async () => {
    await UserProfile.create({ ...ADMIN_2, role: 'admin' })
  })

  const noticesFor = async (client: typeof admin) => (await client.get('/api/notifications')).body
  const reviewNotices = () => Notification.find({ type: { $in: ['gear_suggestion', 'gear_unverified'] } }).lean()

  it('tells every admin about a suggestion, and clears it for all of them once one reviews it', async () => {
    const { body: product } = await addProduct(MARIPOSA)
    const { body: suggestion } = await as.viewer.post(`/api/gear/catalog/${product._id}/suggestions`).send({ changes: { weightGrams: 900 } })

    for (const client of [admin, admin2]) {
      expect(await noticesFor(client)).toContainEqual(expect.objectContaining({
        type: 'gear_suggestion', fromName: USERS.viewer.name, subject: 'Gossamer Gear Mariposa 60', suggestionId: suggestion._id, productId: product._id, read: false,
      }))
    }
    expect((await noticesFor(as.viewer)).length).toBe(0)

    await admin2.post(`/api/gear/suggestions/${suggestion._id}/reject`)
    expect(await Notification.find({ type: 'gear_suggestion' }).lean()).toEqual([])
  })

  it('keeps a suggestion’s notices when approving it fails and hands it back', async () => {
    const { body: product } = await addProduct(MARIPOSA)
    await as.editor.post('/api/gear-items').send({ productId: product._id, variantId: product.variants[0]._id })
    const { body: suggestion } = await as.viewer.post(`/api/gear/catalog/${product._id}/suggestions`).send({ changes: { variants: [{ label: 'Medium' }] } })

    expect((await admin.post(`/api/gear/suggestions/${suggestion._id}/approve`)).status).toBe(400)
    expect(await Notification.countDocuments({ type: 'gear_suggestion' })).toBe(2)
  })

  it('keeps one running unverified count per admin, gone once every product is verified', async () => {
    const { body: first } = await addProduct(MARIPOSA)
    const { body: second } = await as.editor.post('/api/gear/catalog').send({ product: { brand: 'Osprey', name: 'Exos 58', category: 'pack' } })

    const summaries = await Notification.find({ type: 'gear_unverified' }).lean()
    expect(summaries.map((n) => [n.toSub, n.count, n.fromName]).sort()).toEqual([
      [ADMIN_2.sub, 2, USERS.editor.name], [ADMIN.sub, 2, USERS.editor.name],
    ])

    await admin.patch('/api/notifications/read-all')
    await admin.patch(`/api/gear/catalog/${first._id}`).send({ status: 'verified' })
    expect(await Notification.findOne({ toSub: ADMIN.sub, type: 'gear_unverified' }).lean()).toMatchObject({ count: 1, read: true })

    await admin2.patch(`/api/gear/catalog/${second._id}`).send({ status: 'verified' })
    expect(await reviewNotices()).toEqual([])
  })

  it('never alerts an admin about their own addition, but keeps their count right', async () => {
    await addProduct(MARIPOSA)
    await admin.post('/api/gear/catalog').send({ product: { brand: 'Osprey', name: 'Exos 58', category: 'pack' } })

    expect(await Notification.findOne({ toSub: ADMIN.sub, type: 'gear_unverified' }).lean()).toMatchObject({ count: 2 })
    expect(await Notification.findOne({ toSub: ADMIN_2.sub, type: 'gear_unverified' }).lean()).toMatchObject({ count: 2, fromSub: ADMIN.sub })
  })

  it('brings a raised running notice back to the top of the bell, sorted by when it was raised', async () => {
    await addProduct(MARIPOSA)
    const raised = await Notification.findOne({ toSub: ADMIN.sub, type: 'gear_unverified' }).lean()
    await Notification.updateOne({ _id: raised?._id }, { $set: { createdAt: new Date('2026-01-01'), read: true } }, { overwriteImmutable: true, timestamps: false })
    await Notification.create({ toSub: ADMIN.sub, fromSub: 'x', fromName: 'X', type: 'invite_accepted', tripId: 't', tripTitle: 'Newer trip', status: 'accepted', createdAt: new Date('2026-06-01') })

    await as.editor.post('/api/gear/catalog').send({ product: { brand: 'Osprey', name: 'Exos 58', category: 'pack' } })
    const [top] = (await admin.get('/api/notifications')).body
    expect(top).toMatchObject({ type: 'gear_unverified', count: 2, read: false, fromName: USERS.editor.name })
  })

  it('alerts the other admins when a verified product is sent back, even after the count reached 0', async () => {
    const { body: product } = await addProduct(MARIPOSA)
    await admin.patch(`/api/gear/catalog/${product._id}`).send({ status: 'verified' })
    expect(await Notification.countDocuments({ type: 'gear_unverified' })).toBe(0)

    await admin.patch(`/api/gear/catalog/${product._id}`).send({ status: 'unverified' })
    expect(await Notification.findOne({ toSub: ADMIN_2.sub, type: 'gear_unverified' }).lean()).toMatchObject({ count: 1, read: false, fromSub: ADMIN.sub })
    expect(await Notification.findOne({ toSub: ADMIN.sub, type: 'gear_unverified' }).lean()).toBeNull()
  })

  it('shows admins their role on /me, and after removing their avatar', async () => {
    expect((await admin.get('/api/auth/me')).body.user.role).toBe('admin')
    expect((await admin.delete('/api/auth/me/avatar')).body.user.role).toBe('admin')
    expect((await as.owner.get('/api/auth/me')).body.user.role).toBe('user')
  })
})

describe('the admin catalog list', () => {
  it('lists every product A→Z with who added it and how many distinct people own it', async () => {
    const { body: mariposa } = await addProduct(MARIPOSA)
    await as.editor.post('/api/gear/catalog').send({ product: { brand: 'Big Agnes', name: 'Copper Spur', category: 'shelter' } })
    await as.editor.post('/api/gear-items').send({ productId: mariposa._id, variantId: mariposa.variants[0]._id })
    await as.editor.post('/api/gear-items').send({ productId: mariposa._id, variantId: mariposa.variants[1]._id })
    await as.viewer.post('/api/gear-items').send({ productId: mariposa._id, variantId: mariposa.variants[0]._id })

    const res = await admin.get('/api/gear/products')
    expect(res.body.every((p: { status: string }) => p.status === 'unverified')).toBe(true)
    expect(res.body.map((p: { name: string; owners: number; addedBy: string }) => [p.name, p.owners, p.addedBy])).toEqual([
      ['Copper Spur', 0, USERS.editor.name], ['Mariposa 60', 2, USERS.owner.name],
    ])
  })

  it('sorts brands ignoring case', async () => {
    await addProduct({ brand: 'osprey', name: 'Exos 58', category: 'pack' })
    await addProduct({ brand: 'Big Agnes', name: 'Copper Spur', category: 'shelter' })
    expect((await admin.get('/api/gear/products')).body.map((p: { brand: string }) => p.brand)).toEqual(['Big Agnes', 'osprey'])
  })

  it('counts what needs review: unverified, or verified with a suggestion waiting', async () => {
    const { body: verified } = await addProduct(MARIPOSA)
    await addProduct({ brand: 'Osprey', name: 'Exos 58', category: 'pack' })
    await admin.patch(`/api/gear/catalog/${verified._id}`).send({ status: 'verified' })
    expect((await admin.get('/api/gear/review-count')).body).toEqual({ needsReview: 1 })

    await as.viewer.post(`/api/gear/catalog/${verified._id}/suggestions`).send({ changes: { weightGrams: 900 } })
    expect((await admin.get('/api/gear/review-count')).body).toEqual({ needsReview: 2 })
  })

  it('is admins only', async () => {
    expect((await as.owner.get('/api/gear/products')).status).toBe(403)
    expect((await as.owner.get('/api/gear/review-count')).status).toBe(403)
  })
})

describe('AI check against the maker’s specs', () => {
  let productId: string
  let sizeIds: string[]
  beforeEach(async () => {
    vi.stubEnv('AI_FEATURES_ENABLED', 'true')
    create.mockReset()
    const { body } = await addProduct(MARIPOSA)
    productId = body._id
    sizeIds = body.variants.map((v: { _id: string }) => v._id)
  })

  const answer = (found: Record<string, unknown>, stop_reason = 'end_turn') =>
    create.mockResolvedValue({ ...webSearchResponse(JSON.stringify(found)), stop_reason, model: 'claude-sonnet-5-5', usage: CHECK_USAGE })
  const check = () => admin.post(`/api/gear/catalog/${productId}/check`)
  const MAKER_PAGE = 'https://www.gossamergear.com/products/mariposa-60'
  const CHECK_USAGE = { input_tokens: 12_000, output_tokens: 800, cache_read_input_tokens: 0, server_tool_use: { web_search_requests: 2, web_fetch_requests: 0 } }

  it('saves corrections and fill-ins, asking the current Sonnet with a refusal fallback', async () => {
    answer({ link: MAKER_PAGE, variants: [{ label: 'Small', weightGrams: 860 }, { label: 'Medium', weightGrams: 940 }], volumeL: 60, confidence: 'high' })

    const res = await check()
    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({
      verdict: 'differs', confidence: 'high', checkedBySub: ADMIN.sub,
      changes: { link: MAKER_PAGE, volumeL: 60, variants: [{ id: sizeIds[0], label: 'Small', weightGrams: 860 }, { id: sizeIds[1], label: 'Medium', weightGrams: 938 }] },
    })
    expect(create.mock.lastCall?.[0]).toMatchObject({
      model: 'claude-sonnet-5-5', fallbacks: 'default', betas: ['server-side-fallback-2026-07-01'],
      tools: [{ type: 'web_search_20260209' }],
    })
    expect(lastUserMessage(create)).toContain('The catalog lists these sizes: Small, Medium.')
    const [listed] = (await admin.get('/api/gear/products')).body
    expect(listed.aiCheck.verdict).toBe('differs')
    expect(listed.specsRevision).toBe(0)
  })

  it('changes nothing when unsure it found the product, or when the model declines', async () => {
    answer({ variants: [{ label: 'Small', weightGrams: 700 }], confidence: 'low' })
    expect((await check()).body).toMatchObject({ verdict: 'unconfirmed', changes: {} })

    answer({ variants: [{ label: 'Small', weightGrams: 700 }], confidence: 'high' }, 'refusal')
    expect((await check()).body).toMatchObject({ verdict: 'unconfirmed', confidence: 'low', changes: {} })
  })

  const savedCheck = async () => (await GearProduct.findById(productId).select('+aiCheck').lean())?.aiCheck

  it('keeps the suggestions an edit didn’t touch, and is gone once they’re all applied', async () => {
    answer({ link: MAKER_PAGE, variants: [{ label: 'Small', weightGrams: 860 }], confidence: 'high' })
    const { body: saved } = await check()
    await admin.patch(`/api/gear/catalog/${productId}`).send({ status: 'verified' })
    expect(Object.keys((await savedCheck())?.changes ?? {})).toEqual(['variants', 'link'])

    await admin.patch(`/api/gear/catalog/${productId}`).send({ changes: { link: saved.changes.link } })
    expect(Object.keys((await savedCheck())?.changes ?? {})).toEqual(['variants'])

    await admin.patch(`/api/gear/catalog/${productId}`).send({ changes: { variants: saved.changes.variants } })
    expect(await GearProduct.findById(productId).lean()).toMatchObject({ link: MAKER_PAGE })
    expect(await savedCheck()).toBeUndefined()
  })

  it('never shows a saved check outside the admin catalog', async () => {
    answer({ link: MAKER_PAGE, confidence: 'high' })
    await check()
    await as.editor.post('/api/gear-items').send({ productId, variantId: sizeIds[0] })
    const [found] = (await as.viewer.get('/api/gear/catalog?q=mariposa')).body
    const [item] = (await as.editor.get('/api/gear-items')).body
    expect(found.aiCheck).toBeUndefined()
    expect(item.product.aiCheck).toBeUndefined()
  })

  it('saves a check that a verify overlapped, but not one that a field edit did', async () => {
    const during = (patch: Record<string, unknown>) => create.mockImplementation(async () => {
      await admin.patch(`/api/gear/catalog/${productId}`).send(patch)
      return { ...webSearchResponse(JSON.stringify({ link: MAKER_PAGE, confidence: 'high' })), stop_reason: 'end_turn', model: 'claude-sonnet-5-5', usage: CHECK_USAGE }
    })
    during({ status: 'verified' })
    expect((await check()).status).toBe(200)

    during({ changes: { volumeL: 60 } })
    expect((await check()).status).toBe(409)
  })

  it('resumes a paused turn, sending the paused content back', async () => {
    create
      .mockResolvedValueOnce({ content: [{ type: 'server_tool_use', id: 'srvtoolu_1' }], stop_reason: 'pause_turn', model: 'claude-sonnet-5-5', usage: CHECK_USAGE })
      .mockResolvedValueOnce({ ...webSearchResponse(JSON.stringify({ link: MAKER_PAGE, confidence: 'high' })), stop_reason: 'end_turn', model: 'claude-sonnet-5-5', usage: CHECK_USAGE })

    expect((await check()).body).toMatchObject({ verdict: 'filled', changes: { link: MAKER_PAGE } })
    expect(create).toHaveBeenCalledTimes(2)
    expect(create.mock.lastCall?.[0].messages[1]).toEqual({ role: 'assistant', content: [{ type: 'server_tool_use', id: 'srvtoolu_1' }] })
  })

  it('draws on the admins’ own monthly pool, never anyone’s personal quota', async () => {
    answer({ link: MAKER_PAGE, confidence: 'high' })
    await check()
    expect(await AiUsage.findOne({ sub: ADMIN_CHECK_USAGE_SUB }).lean()).toMatchObject({ count: 1 })
    expect((await admin.get('/api/ai-usage')).body.used).toBe(0)

    await AiUsage.updateOne({ sub: ADMIN_CHECK_USAGE_SUB }, { count: ADMIN_CHECK_MONTHLY_LIMIT })
    expect((await check()).status).toBe(429)
  })

  it('is admins only', async () => {
    expect((await as.owner.post(`/api/gear/catalog/${productId}/check`)).status).toBe(403)
    expect(create).not.toHaveBeenCalled()
  })
})
