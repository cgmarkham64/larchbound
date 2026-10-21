import { Router } from 'express'
import mongoose from 'mongoose'

const MONGO_CONNECTED = 1
const HTTP_SERVICE_UNAVAILABLE = 503

// /health is what the deploy workflow curls on the box; /api/health is the same
// check reachable through CloudFront (which only forwards /api/*) for the
// Route 53 uptime monitor. Both report unhealthy if MongoDB is disconnected.
export const HEALTH_PATHS = ['/health', '/api/health']

const router = Router()

router.get(HEALTH_PATHS, (_req, res) => {
  const dbConnected = mongoose.connection.readyState === MONGO_CONNECTED
  res.status(dbConnected ? 200 : HTTP_SERVICE_UNAVAILABLE).json({ ok: dbConnected })
})

export default router
