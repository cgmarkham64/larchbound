import { Router } from 'express'
import { UserProfile } from '../models/UserProfile'
import { asyncRoute } from '../utils/routeHelpers'
import { createRateLimiter } from '../utils/rateLimit'

const router = Router()

const SEARCH_RESULT_LIMIT = 8

const SEARCH_WINDOW_MINUTES = 1
const SEARCH_MAX_PER_WINDOW = 20

const searchLimiter = createRateLimiter({
  windowMinutes: SEARCH_WINDOW_MINUTES,
  max: SEARCH_MAX_PER_WINDOW,
  message: 'Too many searches — try again in a minute',
})

// GET /api/users/search?q=<query>
// Returns up to 8 users matching name or email (case-insensitive). Excludes the caller.
// Email is intentionally omitted from results to prevent harvesting.
router.get('/search', searchLimiter, asyncRoute(async (req, res) => {
  const { q } = req.query
  if (!q || typeof q !== 'string' || q.trim().length < 2) {
    return res.json([])
  }
  const escaped = q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(escaped, 'i')
  const users = await UserProfile.find({
    sub: { $ne: req.user.sub },
    $or: [{ name: regex }, { email: regex }],
  })
    .select('sub name')
    .limit(SEARCH_RESULT_LIMIT)
    .lean()
  res.json(users)
}))

export default router