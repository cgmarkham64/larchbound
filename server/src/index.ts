import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app'
import { logger } from './utils/logger'
import { registerProcessLogging, registerMongoLogging } from './utils/lifecycleLogging'
import { migrateAllLegacyFood } from './services/planFoodService'

const DEFAULT_PORT = 8000

registerProcessLogging()
registerMongoLogging()

const app = createApp()
const PORT = process.env.PORT ?? DEFAULT_PORT
const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/larchbound'

// A failed migration is logged (and alarms) but doesn't keep the API down —
// it retries on the next restart.
async function runLegacyFoodMigration() {
  try {
    const migrated = await migrateAllLegacyFood()
    if (migrated > 0) logger.info({ migrated }, 'Moved legacy trip food into per-person PlanFood')
  } catch (err) {
    logger.error({ err }, 'Legacy food migration failed')
  }
}

mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    logger.info('MongoDB connected')
    // Before listening, so no request ever sees an owner's meals on a shared trip.
    await runLegacyFoodMigration()
    app.listen(PORT, () => logger.info(`API running on http://localhost:${PORT}`))
  })
  .catch((err) => {
    logger.fatal({ err }, 'MongoDB connection failed')
    process.exit(1)
  })
