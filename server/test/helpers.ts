import { randomUUID } from 'crypto'
import type { Express } from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, inject } from 'vitest'

/** A local-auth (HS256) token, signed with the test JWT_SECRET from vitest.config.mts. */
export function tokenFor(sub: string, name: string, email: string, options: jwt.SignOptions = {}): string {
  return jwt.sign({ sub, name, email }, process.env.JWT_SECRET ?? '', { expiresIn: '1h', ...options })
}

/** supertest methods that send `token` as the Bearer header. */
export function authed(app: Express, token: string) {
  const agent = request(app)
  const auth = (req: request.Test) => req.set('Authorization', `Bearer ${token}`)
  return {
    get: (url: string) => auth(agent.get(url)),
    post: (url: string) => auth(agent.post(url)),
    put: (url: string) => auth(agent.put(url)),
    patch: (url: string) => auth(agent.patch(url)),
    delete: (url: string) => auth(agent.delete(url)),
  }
}

export type AuthedClient = ReturnType<typeof authed>

async function clearCollections() {
  const collections = await mongoose.connection.db?.collections() ?? []
  await Promise.all(collections.map((c) => c.deleteMany({})))
}

/**
 * Connects mongoose to a fresh database on the in-memory server for this test
 * file with every model's indexes built, clears every collection after each
 * test (indexes survive), and drops it at the end.
 * Pure unit tests don't call this, so they never touch Mongo.
 */
export function setupTestDb() {
  beforeAll(async () => {
    await mongoose.connect(inject('mongoUri'), { dbName: `test-${randomUUID()}` })
    // Unique indexes (e.g. one journal day per trip + date) build in the
    // background; wait for them so tests see the same constraints as prod.
    await mongoose.connection.syncIndexes()
  })
  afterEach(clearCollections)
  afterAll(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
}
