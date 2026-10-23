import { Router } from 'express'
import { asyncRoute, HttpError } from '../utils/routeHelpers'
import { lookupFoodMacros } from '../services/foodMacrosService'
import { withAiQuota } from '../services/aiUsageService'

const router = Router()

router.post('/macros', asyncRoute(async (req, res) => {
  const { name } = req.body as { name?: string }
  if (!name?.trim()) throw new HttpError(400, 'name is required')

  res.json(await withAiQuota(req.user.sub, undefined, () => lookupFoodMacros(name.trim())))
}))

export default router
