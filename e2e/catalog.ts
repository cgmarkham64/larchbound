import { randomUUID } from 'node:crypto'
import { MongoClient } from 'mongodb'
import { apiAs, expect, type TestUser } from './fixtures'
import { DB_NAME, MONGO_URL } from './e2e.constants'

/**
 * Makes `user` an admin. Production sets the role by hand in Atlas and the app has no endpoint
 * for it, so this writes the e2e database directly. Call before the user's page first loads —
 * the app reads the role from /me at startup.
 */
export async function makeAdmin(user: TestUser) {
  const client = await MongoClient.connect(MONGO_URL)
  try {
    const { matchedCount } = await client.db(DB_NAME).collection('userprofiles').updateOne({ sub: user.user.id }, { $set: { role: 'admin' } })
    expect(matchedCount).toBe(1)
  } finally {
    await client.close()
  }
}

/** A brand no other spec shares — the catalog is one collection for every parallel test. */
export function uniqueBrand() {
  return `E2E ${randomUUID().slice(0, 8)}`
}

export interface SeededProduct {
  _id: string
  brand: string
  name: string
}

/** Adds an unverified product to the shared catalog as `user`. */
export async function addProduct(user: TestUser, product: { brand: string; name: string; category: string; weightGrams?: number }): Promise<SeededProduct> {
  const api = await apiAs(user)
  const res = await api.post('/api/gear/catalog', { data: { product } })
  expect(res.ok(), await res.text()).toBe(true)
  return res.json()
}

/** Suggests a correction to a catalog product as `user`. */
export async function suggestCorrection(user: TestUser, productId: string, changes: Record<string, unknown>, note?: string) {
  const api = await apiAs(user)
  const res = await api.post(`/api/gear/catalog/${productId}/suggestions`, { data: { changes, note } })
  expect(res.ok(), await res.text()).toBe(true)
}
