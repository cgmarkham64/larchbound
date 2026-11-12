import { Router } from 'express'
import { asyncRoute } from '../utils/routeHelpers'
import { listUpcomingTripTargets, resetTripTargets } from '../services/planFoodService'
import { parseTripTargetsReset } from '../utils/tripTargetsInput'

const router = Router()

// The caller's upcoming trips with Food targets of their own, so changing an
// account default can offer to update them.
router.get('/trip-targets', asyncRoute(async (req, res) => {
  res.json({ trips: await listUpcomingTripTargets(req.user.sub) })
}))

router.post('/trip-targets/reset', asyncRoute(async (req, res) => {
  await resetTripTargets(req.user.sub, parseTripTargetsReset(req.body))
  res.status(204).end()
}))

export default router
