import { Router } from 'express'
import { Trip } from '../models/Trip'
import { UserProfile } from '../models/UserProfile'
import { JournalDay } from '../models/JournalDay'
import { Notification } from '../models/Notification'
import { asyncRoute, requireOwner, HttpError } from '../utils/routeHelpers'
import {
  normalizeShared, fetchTripForRead, fetchTripForEdit, partySizeFor, SharedEntry,
  listTripsForUser, getTripForUser, createTrip, updateTrip, removeMember,
} from '../services/tripService'
import { getMyFood, saveMyFood, deleteTripFood, deleteMemberFood } from '../services/planFoodService'
import { getMyGear, packLoadout, saveMyGear, saveMyWater, markGearReviewed, deleteTripGear, deleteMemberGear } from '../services/planGearService'
import { partyTotals } from '../services/gearPartyService'
import { getMyDepart, saveMyDepart, deleteTripDepart, deleteMemberDepart } from '../services/planDepartService'
import { parseLoadoutPick, parsePackEntries, parseWaterLiters } from '../utils/planGearInput'
import { suggestPermits, lookupPermit, pickZoneProduct } from '../services/permitService'
import type { PermitLink, ZoneProductInput } from '../services/permitService'
import { rejectInvalidId } from '../utils/objectId'
import { withAiQuota } from '../services/aiUsageService'

const router = Router()

router.param('id', rejectInvalidId)

router.get('/', asyncRoute(async (req, res) => {
  res.json(await listTripsForUser(req.user.sub))
}))

router.get('/:id', asyncRoute(async (req, res) => {
  res.json(await getTripForUser(req.params.id as string, req.user.sub))
}))

router.post('/', asyncRoute(async (req, res) => {
  const trip = await createTrip(req.user.sub, req.body as Record<string, unknown>)
  res.status(201).json(trip)
}))

router.put('/:id', asyncRoute(async (req, res) => {
  res.json(await updateTrip(req.params.id as string, req.user.sub, req.body as Record<string, unknown>))
}))

// ─── Per-person food ──────────────────────────────────────────────────────────

router.get('/:id/food', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ food: await getMyFood(trip, req.user.sub) })
}))

router.put('/:id/food', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ food: await saveMyFood(trip, req.user.sub, (req.body as { food?: unknown }).food) })
}))

// ─── Per-person Depart checklist ──────────────────────────────────────────────

router.get('/:id/depart', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ depart: await getMyDepart(trip, req.user.sub) })
}))

router.put('/:id/depart', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ depart: await saveMyDepart(trip, req.user.sub, req.body) })
}))

// ─── Per-person gear ──────────────────────────────────────────────────────────

router.get('/:id/gear', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ gear: await getMyGear(trip, req.user.sub) })
}))

router.put('/:id/gear', asyncRoute(async (req, res) => {
  const entries = parsePackEntries(req.body)
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ gear: await saveMyGear(trip, req.user.sub, entries) })
}))

router.put('/:id/gear/water', asyncRoute(async (req, res) => {
  const liters = parseWaterLiters(req.body)
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ gear: await saveMyWater(trip, req.user.sub, liters) })
}))

router.post('/:id/gear/loadout', asyncRoute(async (req, res) => {
  const loadoutId = parseLoadoutPick(req.body)
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ gear: await packLoadout(trip, req.user.sub, loadoutId) })
}))

router.post('/:id/gear/reviewed', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  await markGearReviewed(trip, req.user.sub)
  res.status(204).send()
}))

router.get('/:id/gear/party', asyncRoute(async (req, res) => {
  const trip = await fetchTripForRead(req.params.id as string, req.user.sub)
  res.json({ members: await partyTotals(trip) })
}))

router.post('/:id/share', asyncRoute(async (req, res) => {
  const trip = await Trip.findById(req.params.id)
  if (!trip) throw new HttpError(404, 'Not found')
  requireOwner(trip.ownerSub, req.user.sub)

  const { sub, role = 'edit' } = req.body
  if (typeof sub !== 'string' || !sub) throw new HttpError(400, 'sub required')
  if (!['read', 'edit'].includes(role)) throw new HttpError(400, 'role must be read or edit')
  if (sub === req.user.sub) throw new HttpError(400, 'Cannot share with yourself')

  const target = await UserProfile.findOne({ sub }).lean()
  if (!target) throw new HttpError(404, 'User not found')

  const alreadyShared = normalizeShared(trip.sharedWith as Array<SharedEntry | string>).some((e) => e.sub === sub)
  if (alreadyShared) return res.json({ ok: true, name: target.name })

  const existing = await Notification.findOne({
    toSub: sub, fromSub: req.user.sub, tripId: trip._id.toString(),
    type: 'trip_share_invite', status: 'pending',
  })
  if (!existing) {
    await Notification.create({
      toSub: sub,
      fromSub: req.user.sub,
      fromName: req.user.name,
      type: 'trip_share_invite',
      tripId: trip._id.toString(),
      tripTitle: trip.title,
      status: 'pending',
      role,
    })
  }

  res.json({ ok: true, name: target.name })
}))

router.delete('/:id/leave', asyncRoute(async (req, res) => {
  const trip = await Trip.findById(req.params.id)
  if (!trip) throw new HttpError(404, 'Not found')
  if (trip.ownerSub === req.user.sub) throw new HttpError(400, 'Owner cannot leave their own trip')
  const shared = normalizeShared(trip.sharedWith as Array<SharedEntry | string>)
  if (!shared.some((e) => e.sub === req.user.sub)) throw new HttpError(400, 'Not a collaborator')

  await removeMember(trip._id, req.user.sub)
  await deleteMemberFood(req.params.id as string, req.user.sub)
  await deleteMemberGear(req.params.id as string, req.user.sub)
  await deleteMemberDepart(req.params.id as string, req.user.sub)
  res.status(204).send()
}))

router.delete('/:id/share/:sub', asyncRoute(async (req, res) => {
  const trip = await Trip.findById(req.params.id)
  if (!trip) throw new HttpError(404, 'Not found')
  requireOwner(trip.ownerSub, req.user.sub)

  await removeMember(trip._id, req.params.sub as string)
  await deleteMemberFood(req.params.id as string, req.params.sub as string)
  await deleteMemberGear(req.params.id as string, req.params.sub as string)
  await deleteMemberDepart(req.params.id as string, req.params.sub as string)

  // Cancel any pending invite so the removed user can't accept it after revocation
  await Notification.deleteMany({
    toSub: req.params.sub,
    tripId: req.params.id,
    type: 'trip_share_invite',
    status: 'pending',
  })

  res.status(204).send()
}))

router.delete('/:id', asyncRoute(async (req, res) => {
  const trip = await Trip.findById(req.params.id)
  if (!trip) throw new HttpError(404, 'Not found')
  requireOwner(trip.ownerSub, req.user.sub)
  await trip.deleteOne()
  await JournalDay.deleteMany({ tripId: req.params.id })
  await deleteTripFood(req.params.id as string)
  await deleteTripGear(req.params.id as string)
  await deleteTripDepart(req.params.id as string)
  res.status(204).send()
}))

// ─── Permit suggestion ────────────────────────────────────────────────────────

router.post('/:id/permits/suggest', asyncRoute(async (req, res) => {
  const trip = await fetchTripForEdit(req.params.id as string, req.user.sub)
  const partySize = partySizeFor(trip)

  const gpxPlanned = trip.gpxPlanned as { coordinates?: [number, number, number][] } | undefined

  const result = await withAiQuota(req.user.sub, req.params.id as string, () => suggestPermits({
    title:     trip.title as string | undefined,
    location:  trip.location as string | undefined,
    startDate: (trip.startDate as Date | undefined)?.toString(),
    endDate:   (trip.endDate as Date | undefined)?.toString(),
    partySize,
    gpxCoords: gpxPlanned?.coordinates,
  }))

  res.json(result)
}))

router.post('/:id/permits/lookup', asyncRoute(async (req, res) => {
  const trip = await fetchTripForEdit(req.params.id as string, req.user.sub)

  const { permitName, links = [] } = req.body as { permitName?: string; links?: PermitLink[] }
  if (!permitName?.trim()) throw new HttpError(400, 'permitName is required')
  const partySize = partySizeFor(trip)

  const result = await withAiQuota(req.user.sub, req.params.id as string, () => lookupPermit(permitName.trim(), {
    title:     trip.title as string | undefined,
    location:  trip.location as string | undefined,
    startDate: (trip.startDate as Date | undefined)?.toString(),
    endDate:   (trip.endDate as Date | undefined)?.toString(),
    partySize,
  }, links))

  res.json(result)
}))

router.post('/:id/permits/zone-product', asyncRoute(async (req, res) => {
  const trip = await fetchTripForEdit(req.params.id as string, req.user.sub)

  const input = req.body as ZoneProductInput
  if (!input?.zoneName || !input?.recgov) throw new HttpError(400, 'zoneName and recgov are required')
  const partySize = partySizeFor(trip)

  const result = await withAiQuota(req.user.sub, req.params.id as string, () => pickZoneProduct(input, partySize))
  res.json(result)
}))

export default router