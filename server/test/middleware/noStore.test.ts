import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { createApp } from '../../src/app'
import { setupTestDb } from '../helpers'
import { clientsFor, seedProfiles } from '../fixtures'

setupTestDb()

const app = createApp()
const as = clientsFor(app)

describe('API responses are never cached', () => {
  it('marks personal data no-store', async () => {
    await seedProfiles()
    const res = await as.owner.get('/api/auth/me/contacts')
    expect(res.status).toBe(200)
    expect(res.headers['cache-control']).toBe('no-store')
  })

  it('marks errors no-store too', async () => {
    const res = await request(app).get('/api/trips')
    expect(res.status).toBe(401)
    expect(res.headers['cache-control']).toBe('no-store')
  })
})
