import { randomUUID } from 'crypto'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { afterAll, afterEach, beforeAll, inject } from 'vitest'

/** A local-auth (HS256) token, signed with the test JWT_SECRET from vitest.config.mts. */
export function tokenFor(sub: string, name: string, email: string, options: jwt.SignOptions = {}): string {
  return jwt.sign({ sub, name, email }, process.env.JWT_SECRET ?? '', { expiresIn: '1h', ...options })
}

async function clearCollections() {
  const collections = await mongoose.connection.db?.collections() ?? []
  await Promise.all(collections.map((c) => c.deleteMany({})))
}

/**
 * Connects mongoose to a fresh database on the in-memory server for this test
 * file, clears every collection after each test, and drops it at the end.
 * Pure unit tests don't call this, so they never touch Mongo.
 */
export function setupTestDb() {
  beforeAll(async () => {
    await mongoose.connect(inject('mongoUri'), { dbName: `test-${randomUUID()}` })
  })
  afterEach(clearCollections)
  afterAll(async () => {
    await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  })
}
