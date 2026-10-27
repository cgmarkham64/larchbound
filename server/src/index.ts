import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import authRouter from './routes/auth'
import localAuthRouter from './routes/localAuth'
import gearItemsRouter from './routes/gearItems'
import journalDaysRouter from './routes/journalDays'
import journalScanRouter from './routes/journalScan'
import loadoutsRouter from './routes/loadouts'
import tripsRouter from './routes/trips'
import usersRouter from './routes/users'
import notificationsRouter from './routes/notifications'
import foodRouter from './routes/food'
import aiUsageRouter from './routes/aiUsage'
import healthRouter from './routes/health'
import clientErrorsRouter from './routes/clientErrors'
import { requireAuth, optionalAuth } from './middleware/auth'
import { requireOriginSecret } from './middleware/originVerify'
import { requestLogger } from './middleware/requestLogger'
import { errorHandler } from './middleware/errorHandler'
import { logger } from './utils/logger'
import { registerProcessLogging, registerMongoLogging } from './utils/lifecycleLogging'
import { migrateAllLegacyFood } from './services/planFoodService'

const DEFAULT_PORT = 8000
// CloudFront is the one proxy in front of the API; trusting one hop makes req.ip
// the viewer's address (for logs and rate limits) rather than a CloudFront edge.
const TRUSTED_PROXY_HOPS = 1

registerProcessLogging()
registerMongoLogging()

const app = express()
const PORT = process.env.PORT ?? DEFAULT_PORT
const MONGODB_URI = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/larchbound'

app.set('trust proxy', TRUSTED_PROXY_HOPS)
app.use(requestLogger)
app.use(requireOriginSecret)
app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }))
app.use(healthRouter)
// Public, with its own small body limit — must come before the app-wide JSON parser.
app.use('/api/client-errors', optionalAuth, clientErrorsRouter)
app.use(express.json({ limit: '10mb' }))

// Local dev: register + login routes (only active when KEYCLOAK_JWKS_URI is not set)
if (!process.env.KEYCLOAK_JWKS_URI) {
  app.use('/api/auth', localAuthRouter)
}

// Auth profile routes — login/register handled by Keycloak in Docker
app.use('/api/auth', requireAuth, authRouter)

// Protected routes — all require a valid JWT
app.use('/api/gear-items', requireAuth, gearItemsRouter)
app.use('/api/journal-days', requireAuth, journalDaysRouter)
app.use('/api/journal-scan', requireAuth, journalScanRouter)
app.use('/api/loadouts', requireAuth, loadoutsRouter)
app.use('/api/trips', requireAuth, tripsRouter)
app.use('/api/users', requireAuth, usersRouter)
app.use('/api/notifications', requireAuth, notificationsRouter)
app.use('/api/food', requireAuth, foodRouter)
app.use('/api/ai-usage', requireAuth, aiUsageRouter)

app.use(errorHandler)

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
