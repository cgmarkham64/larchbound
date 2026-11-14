/**
 * The API for Playwright: starts an in-memory mongod (fresh and empty on every
 * start, so e2e can never touch the dev DB) and then the normal entry point
 * against it. Run by playwright.config.ts's webServer; no local MongoDB needed.
 *
 *   npx tsx scripts/e2e-api.ts
 */

import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { MONGO_VERSION } from '../test/mongoVersion'
import { DB_NAME, MONGO_HOST, MONGO_PORT } from '../../e2e/e2e.constants'

const SHUTDOWN_SIGNALS = ['SIGINT', 'SIGTERM'] as const

async function main() {
  // A known port, so specs can set an admin role directly (e2e/catalog.ts).
  const mongod = await MongoMemoryServer.create({ binary: { version: MONGO_VERSION }, instance: { ip: MONGO_HOST, port: MONGO_PORT } })
  for (const signal of SHUTDOWN_SIGNALS) {
    process.once(signal, () => {
      mongod.stop().finally(() => process.exit(0))
    })
  }
  // index.ts reads MONGODB_URI when it loads, so set it before importing.
  process.env.MONGODB_URI = mongod.getUri(DB_NAME)
  await import('../src/index')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
