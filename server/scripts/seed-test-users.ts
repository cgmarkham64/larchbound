/**
 * Seeds local-dev test accounts for exercising trip sharing (owner / editor /
 * viewer). Local auth only — refuses to run against a non-localhost database.
 * Safe to re-run: upserts by email and resets the password.
 *
 *   cd server
 *   npx tsx scripts/seed-test-users.ts
 */

import 'dotenv/config'
import { randomUUID } from 'crypto'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { LocalUser } from '../src/models/LocalUser'
import { UserProfile } from '../src/models/UserProfile'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/larchbound'
const BCRYPT_SALT_ROUNDS = 10
const TEST_PASSWORD = 'larch-test-1234'

const TEST_USERS = [
  { email: 'owner@larchbound.test',  name: 'Test Owner' },
  { email: 'editor@larchbound.test', name: 'Test Editor' },
  { email: 'viewer@larchbound.test', name: 'Test Viewer' },
]

function assertLocalDb(uri: string) {
  const host = new URL(uri).hostname
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(`Refusing to seed test users into non-local database host "${host}"`)
  }
}

async function seedUser(email: string, name: string, passwordHash: string) {
  const existing = await LocalUser.findOne({ email })
  const sub = existing?.sub ?? randomUUID()
  await LocalUser.updateOne({ email }, { $set: { sub, email, name, passwordHash } }, { upsert: true })
  await UserProfile.updateOne({ sub }, { $set: { sub, email, name } }, { upsert: true })
  console.log(`  ${email} (${sub})`)
}

async function main() {
  assertLocalDb(MONGODB_URI)
  await mongoose.connect(MONGODB_URI)
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, BCRYPT_SALT_ROUNDS)
  console.log(`Seeding ${TEST_USERS.length} test user(s)…`)
  for (const u of TEST_USERS) await seedUser(u.email, u.name, passwordHash)
  await mongoose.disconnect()
}

main().catch(err => {
  console.error('Seeding failed:', err)
  process.exit(1)
})
