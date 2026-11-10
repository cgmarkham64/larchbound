import { Router } from 'express'
import { asyncRoute } from '../utils/routeHelpers'
import { rejectInvalidId } from '../utils/objectId'
import { parseGearItemChanges, parseGearItemCreate } from '../utils/gearItemInput'
import {
  createGearItem, deleteGearItem, getMyGearItem, listMyGear, updateGearItem,
} from '../services/gearItemService'

// The caller's closet. Each response item carries its catalog `product` and a
// `resolved` name / category / weight with the owner's overrides applied.
const router = Router()

router.param('id', rejectInvalidId)

router.get('/', asyncRoute(async (req, res) => {
  res.json(await listMyGear(req.user.sub))
}))

router.get('/:id', asyncRoute(async (req, res) => {
  res.json(await getMyGearItem(req.user.sub, req.params.id as string))
}))

router.post('/', asyncRoute(async (req, res) => {
  res.status(201).json(await createGearItem(req.user.sub, parseGearItemCreate(req.body)))
}))

router.put('/:id', asyncRoute(async (req, res) => {
  res.json(await updateGearItem(req.user.sub, req.params.id as string, parseGearItemChanges(req.body)))
}))

router.delete('/:id', asyncRoute(async (req, res) => {
  await deleteGearItem(req.user.sub, req.params.id as string)
  res.status(204).send()
}))

export default router