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

async function adminSubs(): Promise<string[]> {
  const admins = await UserProfile.find({ role: ADMIN_ROLE }).select('sub').lean()
  return admins.map((admin) => admin.sub)
}

/** A notice never fails the change that caused it — the work still shows on the Review tab. */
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
      toSub, fromSub: actor.sub, fromName: actor.name, type: GEAR_SUGGESTION_NOTICE, suggestionId, productId, subject: productLabel,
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

/** Raises (or creates) one admin's running notice as unread with the new count. */
async function raiseSummary(toSub: string, actor: Actor, count: number): Promise<void> {
  const filter = { toSub, type: GEAR_UNVERIFIED_NOTICE }
  const update = { $set: { count, read: false, fromSub: actor.sub, fromName: actor.name } }
  try {
    await Notification.updateOne(filter, update, { upsert: true })
  } catch (err) {
    // A simultaneous add created it first — update that one instead.
    if (!isDuplicateKeyError(err)) throw err
    await Notification.updateOne(filter, update)
  }
}

/** A product was added unverified. The person who added it only gets their count kept right, not a fresh alert. */
export function noticeNewUnverified(actor: Actor): Promise<void> {
  return bestEffort('new unverified product', async () => {
    const [admins, count] = await Promise.all([adminSubs(), unverifiedCount()])
    await Promise.all(admins.map((toSub) => (toSub === actor.sub
      ? Notification.updateOne({ toSub, type: GEAR_UNVERIFIED_NOTICE }, { $set: { count } })
      : raiseSummary(toSub, actor, count))))
  })
}

/** After a product's status changes: a quiet count update, or gone once nothing's waiting. */
export function refreshUnverifiedNotices(): Promise<void> {
  return bestEffort('refreshing the unverified count', async () => {
    const count = await unverifiedCount()
    if (count === 0) await Notification.deleteMany({ type: GEAR_UNVERIFIED_NOTICE })
    else await Notification.updateMany({ type: GEAR_UNVERIFIED_NOTICE }, { $set: { count } }, { timestamps: false })
  })
}
