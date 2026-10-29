/**
 * The API for Playwright: starts an in-memory mongod (fresh and empty on every
 * start, so e2e can never touch the dev DB) and then the normal entry point
 * against it. Run by playwright.config.ts's webServer; no local MongoDB needed.
 *
 *   npx tsx scripts/e2e-api.ts
 */

import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { MONGO_VERSION } from '../test/mongoVersion'

const E2E_DB_NAME = 'larchbound-e2e'
const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'] as const

async function main() {
  const mongod = await MongoMemoryServer.create({ binary: { version: MONGO_VERSION } })
  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      mongod.stop().finally(() => process.exit(0))
    })
  }
  // index.ts reads MONGODB_URI when it loads, so set it before importing.
  process.env.MONGODB_URI = mongod.getUri(E2E_DB_NAME)
  await import('../src/index')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
