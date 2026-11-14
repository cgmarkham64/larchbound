import type { Types } from 'mongoose'
import { GearProduct } from '../models/GearProduct'
import { GEAR_SUGGESTION_NOTICE, GEAR_UNVERIFIED_NOTICE, Notification } from '../models/Notification'
import { ADMIN_ROLE, UserProfile } from '../models/UserProfile'
import { logger, toError } from '../utils/logger'
import { isDuplicateKeyError } from '../utils/routeHelpers'

// Tells every admin there's catalog review to do, and takes it back once it's done.
// A suggestion gets a notice of its own; unverified products share one running count.

/** Whoever made the change — a notice never goes back to them. */
export interface Actor {
  sub: string
  name: string
}

const senderOf = (actor: Actor) => ({ fromSub: actor.sub, fromName: actor.name })

async function adminSubs(): Promise<string[]> {
  const admins = await UserProfile.find({ role: ADMIN_ROLE }).select('sub').lean()
  return admins.map((admin) => admin.sub)
}

/** A notice never fails the change that caused it — the work still shows on the Catalog tab. */
async function bestEffort(what: string, work: () => Promise<unknown>): Promise<void> {
  try {
    await work()
  } catch (err) {
    logger.warn({ err: toError(err) }, `Gear review notice: ${what} failed`)
  }
}

interface SuggestionRef {
  suggestionId: Types.ObjectId
  productId: Types.ObjectId
  /** The product as "Brand Name". */
  productLabel: string
}

export function noticeNewSuggestion(actor: Actor, { suggestionId, productId, productLabel }: SuggestionRef): Promise<void> {
  return bestEffort('new suggestion', async () => {
    const recipients = (await adminSubs()).filter((sub) => sub !== actor.sub)
    await Notification.insertMany(recipients.map((toSub) => ({
      toSub, ...senderOf(actor), type: GEAR_SUGGESTION_NOTICE, suggestionId, productId, subject: productLabel,
    })))
  })
}

/** Any admin approving or rejecting it clears it for all of them. */
export function clearSuggestionNotices(suggestionId: string): Promise<void> {
  return bestEffort('clearing a suggestion', () => Notification.deleteMany({ type: GEAR_SUGGESTION_NOTICE, suggestionId }))
}

function unverifiedCount(): Promise<number> {
  return GearProduct.countDocuments({ status: 'unverified' })
}

/**
 * Raises (or creates) one admin's running notice: unread, and new again — the bell sorts and pages by
 * createdAt, so an old notice raised in place would sink below newer ones, or off the end of the list.
 */
async function raiseSummary(toSub: string, actor: Actor): Promise<void> {
  const filter = { toSub, type: GEAR_UNVERIFIED_NOTICE }
  const now = new Date()
  const update = { $set: { read: false, createdAt: now, updatedAt: now, ...senderOf(actor) } }
  // Straight to the driver: Mongoose treats createdAt as immutable and keeps the old one on an update or upsert.
  try {
    await Notification.collection.updateOne(filter, update, { upsert: true })
  } catch (err) {
    // A simultaneous raise created it first — update that one instead.
    if (!isDuplicateKeyError(err)) throw err
    await Notification.collection.updateOne(filter, update)
  }
}

/** Every running notice gets the current count, quietly — not unread, not newer. None are left once it's 0. */
async function setUnverifiedCount(): Promise<void> {
  const count = await unverifiedCount()
  if (count === 0) await Notification.deleteMany({ type: GEAR_UNVERIFIED_NOTICE })
  else await Notification.updateMany({ type: GEAR_UNVERIFIED_NOTICE }, { $set: { count } }, { timestamps: false })
}

/**
 * A product became unverified — added, or an admin sent it back. Every other admin is alerted; the
 * person who did it isn't. The count is read after the raise, so whichever of two simultaneous
 * changes finishes last writes the true total.
 */
export function raiseUnverifiedNotices(actor: Actor): Promise<void> {
  return bestEffort('raising the unverified count', async () => {
    const recipients = (await adminSubs()).filter((sub) => sub !== actor.sub)
    await Promise.all(recipients.map((toSub) => raiseSummary(toSub, actor)))
    await setUnverifiedCount()
  })
}

/** After a product is verified: a quiet count update, or gone once nothing's waiting. */
export function refreshUnverifiedNotices(): Promise<void> {
  return bestEffort('refreshing the unverified count', setUnverifiedCount)
}
