import { Router } from 'express'
import { JournalDay } from '../models/JournalDay'
import { asyncRoute, HttpError } from '../utils/routeHelpers'
import { fetchTripForRead, fetchTripForOwner } from '../services/tripService'
import { rejectInvalidId, validObjectId } from '../utils/objectId'

const router = Router()

router.param('id', rejectInvalidId)

function requireTripId(tripId: unknown): string {
  if (typeof tripId !== 'string' || !validObjectId(tripId)) throw new HttpError(400, 'A valid tripId is required')
  return tripId
}

router.get('/', asyncRoute(async (req, res) => {
  const tripId = requireTripId(req.query.tripId)
  await fetchTripForRead(tripId, req.user.sub)
  const days = await JournalDay.find({ tripId }).sort({ dayNumber: 1 }).lean()
  res.json(days)
}))

router.post('/', asyncRoute(async (req, res) => {
  await fetchTripForOwner(requireTripId(req.body.tripId), req.user.sub)
  const day = await JournalDay.create(req.body)
  res.status(201).json(day)
}))

router.put('/:id', asyncRoute(async (req, res) => {
  const day = await JournalDay.findById(req.params.id).lean()
  if (!day) throw new HttpError(404, 'Not found')
  await fetchTripForOwner(String(day.tripId), req.user.sub)
  // tripId is immutable via this route — reassigning it would move the entry into
  // a trip whose write access was never checked.
  const rest = { ...(req.body as Record<string, unknown>) }
  delete rest.tripId
  const updated = await JournalDay.findByIdAndUpdate(req.params.id, rest, {
    returnDocument: 'after',
    runValidators: true,
  }).lean()
  res.json(updated)
}))

router.delete('/:id', asyncRoute(async (req, res) => {
  const day = await JournalDay.findById(req.params.id).lean()
  if (!day) throw new HttpError(404, 'Not found')
  await fetchTripForOwner(String(day.tripId), req.user.sub)
  await JournalDay.findByIdAndDelete(req.params.id)
  res.status(204).send()
}))

export default router