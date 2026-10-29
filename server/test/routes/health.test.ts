import { afterAll, describe, expect, it, inject } from 'vitest'
import mongoose from 'mongoose'
import request from 'supertest'
import { createApp } from '../../src/app'

// No setupTestDb: the first test needs Mongo disconnected. Tests in a file run in order.
const app = createApp()

describe('health checks', () => {
  afterAll(() => mongoose.disconnect())

  it.each(['/health', '/api/health'])('%s is 503 while MongoDB is disconnected', async (path) => {
    const res = await request(app).get(path)
    expect(res.status).toBe(503)
    expect(res.body).toEqual({ ok: false })
  })

  it.each(['/health', '/api/health'])('%s is 200 once connected', async (path) => {
    if (mongoose.connection.readyState !== 1) await mongoose.connect(inject('mongoUri'), { dbName: 'health' })
    expect((await request(app).get(path)).body).toEqual({ ok: true })
  })
})
