import express from 'express'
import cors from 'cors'
import authRouter from './routes/auth'
import localAuthRouter from './routes/localAuth'
import gearItemsRouter from './routes/gearItems'
import gearCatalogRouter from './routes/gearCatalog'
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
import { noStore } from './middleware/noStore'
import { requireOriginSecret } from './middleware/originVerify'
import { requestLogger } from './middleware/requestLogger'
import { errorHandler } from './middleware/errorHandler'

// CloudFront is the one proxy in front of the API; trusting one hop makes req.ip
// the viewer's address (for logs and rate limits) rather than a CloudFront edge.
const TRUSTED_PROXY_HOPS = 1

/** The Express app with every route wired — no DB connection or listener, so tests can drive it. */
export function createApp() {
  const app = express()

  app.set('trust proxy', TRUSTED_PROXY_HOPS)
  app.use(requestLogger)
  app.use(requireOriginSecret)
  app.use(cors({ origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173' }))
  app.use('/api', noStore)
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
  app.use('/api/gear', requireAuth, gearCatalogRouter)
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
  return app
}
