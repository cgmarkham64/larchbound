import { Router } from 'express'
import { asyncRoute, HttpError } from '../utils/routeHelpers'
import { lookupFoodMacros } from '../services/foodMacrosService'
import { withAiQuota } from '../services/aiUsageService'
import { listUpcomingTripTargets, resetTripTargets } from '../services/planFoodService'
import { parseTripTargetsReset } from '../utils/tripTargetsInput'

const router = Router()

router.post('/macros', asyncRoute(async (req, res) => {
  const { name } = req.body as { name?: string }
  if (!name?.trim()) throw new HttpError(400, 'name is required')

  res.json(await withAiQuota(req.user.sub, undefined, () => lookupFoodMacros(name.trim())))
}))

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
