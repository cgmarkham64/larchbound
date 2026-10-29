/**
 * Drops the Playwright database before the e2e API starts, so every run begins
 * empty and Mongoose rebuilds its indexes on connect. Refuses any database
 * that isn't a local `*-e2e` one — it must never touch the dev DB.
 *
 *   MONGODB_URI=mongodb://localhost:27017/larchbound-e2e npx tsx scripts/reset-e2e-db.ts
 */

import mongoose from 'mongoose'

const E2E_DB_SUFFIX = '-e2e'
// URL keeps the brackets on an IPv6 hostname.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

function assertE2eDb(uri: string) {
  const { hostname, pathname } = new URL(uri)
  const dbName = pathname.slice(1)
  if (!LOCAL_HOSTS.includes(hostname) || !dbName.endsWith(E2E_DB_SUFFIX)) {
    throw new Error(`Refusing to drop "${dbName}" on "${hostname}" — only a local *${E2E_DB_SUFFIX} database`)
  }
}

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error('MONGODB_URI is required')
  assertE2eDb(uri)
  await mongoose.connect(uri)
  await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
