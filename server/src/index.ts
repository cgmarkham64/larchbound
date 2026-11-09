import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app'
import { logger } from './utils/logger'
import { registerProcessLogging, registerMongoLogging } from './utils/lifecycleLogging'
import { warnIfRateLimitFlagIgnored } from './utils/rateLimit'
import { migrateAllLegacyFood } from './services/planFoodService'
import { migrateLegacySharedWith } from './services/tripService'

const DEFAULT_PORT = 8000

registerProcessLogging()
registerMongoLogging()
warnIfRateLimitFlagIgnored()

const app = createApp()
const PORT = process.env.PORT ?? DEFAULT_PORT
const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/larchbound'

const STARTUP_MIGRATIONS = [
  { name: 'Legacy food migration', changed: 'Moved legacy trip food into per-person PlanFood', run: migrateAllLegacyFood },
  { name: 'Legacy sharedWith migration', changed: 'Rewrote legacy sharedWith entries as { sub, role }', run: migrateLegacySharedWith },
]

// A failed migration is logged (and alarms) but doesn't keep the API down —
// it retries on the next restart.
async function runStartupMigrations() {
  for (const { name, changed, run } of STARTUP_MIGRATIONS) {
    try {
      const migrated = await run()
      if (migrated > 0) logger.info({ migrated }, changed)
    } catch (err) {
      logger.error({ err }, `${name} failed`)
    }
  }
}

mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    logger.info('MongoDB connected')
    // Before listening, so no request ever sees an owner's meals on a shared trip.
    await runStartupMigrations()
    app.listen(PORT, () => logger.info(`API running on http://localhost:${PORT}`))
  })
  .catch((err) => {
    logger.fatal({ err }, 'MongoDB connection failed')
    process.exit(1)
  })
