import { Router } from 'express'
import { asyncRoute } from '../utils/routeHelpers'
import { rejectInvalidId } from '../utils/objectId'
import { parseLoadoutChanges, parseLoadoutCreate } from '../utils/loadoutInput'
import {
  createLoadout, deleteLoadout, getLoadout, listLoadouts, updateLoadout,
} from '../services/loadoutService'

// The caller's loadouts. Entries reference their closet items by id; the client
// joins them with GET /api/gear-items for names and weights.
const router = Router()

router.param('id', rejectInvalidId)

router.get('/', asyncRoute(async (req, res) => {
  res.json(await listLoadouts(req.user.sub))
}))

router.get('/:id', asyncRoute(async (req, res) => {
  res.json(await getLoadout(req.user.sub, req.params.id as string))
}))

router.post('/', asyncRoute(async (req, res) => {
  res.status(201).json(await createLoadout(req.user.sub, parseLoadoutCreate(req.body)))
}))

router.put('/:id', asyncRoute(async (req, res) => {
  res.json(await updateLoadout(req.user.sub, req.params.id as string, parseLoadoutChanges(req.body)))
}))

router.delete('/:id', asyncRoute(async (req, res) => {
  await deleteLoadout(req.user.sub, req.params.id as string)
  res.status(204).send()
}))

export default router
