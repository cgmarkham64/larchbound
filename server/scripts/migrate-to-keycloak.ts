/**
 * One-time migration: creates each UserProfile in Keycloak, then rewrites every
 * document that stores the old local UUID (sub) to use the Keycloak-issued UUID.
 *
 * Fields updated: every entry in SUB_FIELDS below, plus a trip's sharedWith[]
 * (both the legacy string and the { sub, role } shape) and the carriers of its
 * group gear. A model that stores a new sub field must be added there.
 *
 * Idempotent: if a user already exists in Keycloak (matched by email) the script
 * reuses their existing UUID instead of creating a duplicate.
 *
 * Prerequisites:
 *   - Docker stack running: docker compose up
 *   - Realm "LarchBound" and client "larchbound-app" already created in Keycloak
 *
 * Run:
 *   cd server
 *   npx tsx scripts/migrate-to-keycloak.ts
 *
 * Override defaults with env vars:
 *   MONGODB_URI   (default: mongodb://localhost:27017/larchbound)
 *   KEYCLOAK_URL  (default: http://localhost:8080)
 *   KEYCLOAK_REALM (default: LarchBound)
 *   KEYCLOAK_ADMIN_USER (default: admin)
 *   KEYCLOAK_ADMIN_PASS (default: admin)
 */

import 'dotenv/config'
import mongoose from 'mongoose'
import type { Collection } from 'mongoose'
import { UserProfile } from '../src/models/UserProfile'
import { LocalUser } from '../src/models/LocalUser'
import { Trip } from '../src/models/Trip'
import { Loadout } from '../src/models/Loadout'
import { GearItem } from '../src/models/GearItem'
import { GearProduct } from '../src/models/GearProduct'
import { GearSuggestion } from '../src/models/GearSuggestion'
import { Notification } from '../src/models/Notification'
import { PlanFood } from '../src/models/PlanFood'
import { PlanGear } from '../src/models/PlanGear'
import { AiUsage } from '../src/models/AiUsage'

const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/larchbound'
const KEYCLOAK_URL = process.env.KEYCLOAK_URL ?? 'http://localhost:8080'
const REALM = process.env.KEYCLOAK_REALM ?? 'LarchBound'
const ADMIN_USER = process.env.KEYCLOAK_ADMIN_USER ?? 'admin'
const ADMIN_PASS = process.env.KEYCLOAK_ADMIN_PASS ?? 'admin'

// ── Keycloak Admin API helpers ───────────────────────────────────────────────

async function getAdminToken(): Promise<string> {
  const res = await fetch(`${KEYCLOAK_URL}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'password',
      client_id: 'admin-cli',
      username: ADMIN_USER,
      password: ADMIN_PASS,
    }),
  })
  if (!res.ok) throw new Error(`Failed to get admin token: ${res.status} ${await res.text()}`)
  const data = await res.json() as { access_token: string }
  return data.access_token
}

async function findKeycloakUserByEmail(token: string, email: string): Promise<string | null> {
  const res = await fetch(
    `${KEYCLOAK_URL}/admin/realms/${REALM}/users?email=${encodeURIComponent(email)}&exact=true`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  if (!res.ok) throw new Error(`User search failed: ${res.status} ${await res.text()}`)
  const users = await res.json() as Array<{ id: string; email: string }>
  return users.find(u => u.email.toLowerCase() === email.toLowerCase())?.id ?? null
}

async function createKeycloakUser(token: string, email: string, name: string): Promise<string> {
  const [firstName, ...rest] = name.trim().split(' ')
  const lastName = rest.join(' ') || ''

  const res = await fetch(`${KEYCLOAK_URL}/admin/realms/${REALM}/users`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: email,
      email,
      firstName,
      lastName,
      enabled: true,
      emailVerified: true,
      requiredActions: ['UPDATE_PASSWORD'],
    }),
  })
  if (!res.ok) throw new Error(`Create user failed: ${res.status} ${await res.text()}`)

  // The new user's ID is in the Location header: .../users/{id}
  const location = res.headers.get('Location') ?? ''
  const id = location.split('/').pop()
  if (!id) throw new Error(`Could not extract user ID from Location: ${location}`)
  return id
}

// ── MongoDB update helpers ───────────────────────────────────────────────────

// [report label, collection, field holding a sub]
const SUB_FIELDS: Array<[string, Collection, string]> = [
  ['profile',       UserProfile.collection,    'sub'],
  ['localUser',     LocalUser.collection,      'sub'],
  ['trips',         Trip.collection,           'ownerSub'],
  ['loadouts',      Loadout.collection,        'ownerSub'],
  ['gear',          GearItem.collection,       'ownerSub'],
  ['notifications', Notification.collection,   'toSub'],
  ['notifications', Notification.collection,   'fromSub'],
  ['planFood',      PlanFood.collection,       'sub'],
  ['planGear',      PlanGear.collection,       'sub'],
  ['aiUsage',       AiUsage.collection,        'sub'],
  ['catalog',       GearProduct.collection,    'createdBySub'],
  ['suggestions',   GearSuggestion.collection, 'sub'],
  ['suggestions',   GearSuggestion.collection, 'reviewedBySub'],
]

// Through the driver: sharedWith is a mixed-shape array and planStages is Mixed,
// so these array-filter updates are left to MongoDB rather than cast by Mongoose.
function rewriteTripArrays(oldSub: string, newSub: string) {
  const trips = Trip.collection
  return Promise.all([
    trips.updateMany({ sharedWith: oldSub }, { $set: { 'sharedWith.$[el]': newSub } }, { arrayFilters: [{ el: oldSub }] }),
    trips.updateMany(
      { 'sharedWith.sub': oldSub },
      { $set: { 'sharedWith.$[el].sub': newSub } },
      { arrayFilters: [{ 'el.sub': oldSub }] },
    ),
    trips.updateMany(
      { 'planStages.gear.groupItems.carriedBySub': oldSub },
      { $set: { 'planStages.gear.groupItems.$[item].carriedBySub': newSub } },
      { arrayFilters: [{ 'item.carriedBySub': oldSub }] },
    ),
  ])
}

async function rewriteSub(oldSub: string, newSub: string): Promise<Record<string, number>> {
  const [fieldResults, tripResults] = await Promise.all([
    Promise.all(SUB_FIELDS.map(([, collection, field]) =>
      collection.updateMany({ [field]: oldSub }, { $set: { [field]: newSub } }))),
    rewriteTripArrays(oldSub, newSub),
  ])
  const counts: Record<string, number> = {}
  SUB_FIELDS.forEach(([label], i) => { counts[label] = (counts[label] ?? 0) + fieldResults[i].modifiedCount })
  counts.tripMembers = tripResults.reduce((sum, r) => sum + r.modifiedCount, 0)
  return counts
}

// ── Main ─────────────────────────────────────────────────────────────────────

interface MigrateOutcome {
  /** Already in Keycloak, rather than created now. */
  reused: boolean
  /** The Keycloak id matched the local sub, so nothing was rewritten. */
  skipped: boolean
}

async function migrateUser(token: string, user: { email: string; name: string; sub: string }): Promise<MigrateOutcome> {
  process.stdout.write(`  ${user.email} (local sub: ${user.sub}) … `)

  let keycloakId = await findKeycloakUserByEmail(token, user.email)
  const reused = !!keycloakId
  if (keycloakId) {
    process.stdout.write(`exists in Keycloak (${keycloakId})`)
  } else {
    keycloakId = await createKeycloakUser(token, user.email, user.name)
    process.stdout.write(`created in Keycloak (${keycloakId})`)
  }

  if (keycloakId === user.sub) {
    console.log(' — sub unchanged, skipping DB update')
    return { reused, skipped: true }
  }

  const counts = await rewriteSub(user.sub, keycloakId)
  console.log(` — updated: ${Object.entries(counts).map(([label, n]) => `${label}=${n}`).join(' ')}`)
  return { reused, skipped: false }
}

async function main() {
  console.log('Connecting to MongoDB…')
  await mongoose.connect(MONGODB_URI)

  const users = await UserProfile.find({}).lean()
  console.log(`Found ${users.length} user(s) to migrate.\n`)

  if (users.length === 0) {
    console.log('Nothing to do.')
    await mongoose.disconnect()
    return
  }

  console.log('Fetching Keycloak admin token…')
  const token = await getAdminToken()
  console.log('Token obtained.\n')

  const tally = { created: 0, reused: 0, skipped: 0 }
  for (const user of users) {
    const { reused, skipped } = await migrateUser(token, user)
    tally[reused ? 'reused' : 'created']++
    if (skipped) tally.skipped++
  }

  console.log(`\nDone. Created: ${tally.created}, reused: ${tally.reused}, sub unchanged: ${tally.skipped}`)
  console.log('Users created in Keycloak will be prompted to set a new password on first login.')
  await mongoose.disconnect()
}

main().catch(err => {
  console.error('Migration failed:', err)
  process.exit(1)
})