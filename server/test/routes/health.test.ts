import { afterAll, describe, expect, it, inject } from 'vitest'
import { randomUUID } from 'crypto'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../../src/app'

// No setupTestDb: these tests need to control the connection themselves. Each
// sets the state it needs, so they don't depend on running in order.
const app = createApp()
const MONGO_CONNECTED = 1
const dbName = `test-${randomUUID()}`

async function connect() {
  if (mongoose.connection.readyState !== MONGO_CONNECTED) await mongoose.connect(inject('mongoUri'), { dbName })
}

describe('health checks', () => {
  afterAll(async () => {
    await connect()
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })

  it.each(['/health', '/api/health'])('%s is 503 while MongoDB is disconnected', async (path) => {
    await mongoose.disconnect()
    const res = await request(app).get(path)
    expect(res.status).toBe(503)
    expect(res.body).toEqual({ ok: false })
  })

  it.each(['/health', '/api/health'])('%s is 200 once connected', async (path) => {
    await connect()
    const res = await request(app).get(path)
    expect(res.status).toBe(200)
    expect(res.body).toEqual({ ok: true })
  })
})
