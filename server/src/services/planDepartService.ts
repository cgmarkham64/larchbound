import { PlanDepart } from '../models/PlanDepart'
import { HttpError } from '../utils/routeHelpers'
import { isPlainObject } from '../utils/isPlainObject'
import { parseDepartItems, type DepartItem } from '../utils/departInput'
import { contactFields, parseContactIds, parseContacts, type EmergencyContact, type StoredContact } from '../utils/contactInput'
import type { TripLean } from './tripService'

export interface MyDepart {
  /** null until they first edit their list (the client shows the defaults). */
  items: DepartItem[] | null
  tripContacts: EmergencyContact[]
  hiddenContactIds: string[]
}

type Stored = { items?: DepartItem[] | null; tripContacts?: StoredContact[]; hiddenContactIds?: string[] }

const itemFields = (i: DepartItem): DepartItem => ({ id: i.id, text: i.text, done: i.done })

function toMyDepart(doc: Stored): MyDepart {
  return {
    items: doc.items ? doc.items.map(itemFields) : null,
    tripContacts: (doc.tripContacts ?? []).map(contactFields),
    hiddenContactIds: doc.hiddenContactIds ?? [],
  }
}

/** The caller's own Depart record for a trip, or null if they've never saved any of it. */
export async function getMyDepart(trip: TripLean, sub: string): Promise<MyDepart | null> {
  const doc = await PlanDepart.findOne({ tripId: trip._id, sub }).lean()
  return doc ? toMyDepart(doc) : null
}

// Each part is optional, so a contacts edit never touches the checklist and the reverse.
function departUpdate(body: unknown): Stored {
  if (!isPlainObject(body)) throw new HttpError(400, 'Body must be an object')
  const update: Stored = {
    ...(body.items !== undefined ? { items: parseDepartItems(body.items) } : {}),
    ...(body.tripContacts !== undefined ? { tripContacts: parseContacts(body.tripContacts, 'tripContacts') } : {}),
    ...(body.hiddenContactIds !== undefined ? { hiddenContactIds: parseContactIds(body.hiddenContactIds, 'hiddenContactIds') } : {}),
  }
  if (Object.keys(update).length === 0) throw new HttpError(400, 'Nothing to save')
  return update
}

/** Saves whichever parts are sent — viewers keep their own too — and returns the whole record. */
export async function saveMyDepart(trip: TripLean, sub: string, body: unknown): Promise<MyDepart> {
  const doc = await PlanDepart.findOneAndUpdate(
    { tripId: trip._id, sub }, { $set: departUpdate(body) }, { upsert: true, returnDocument: 'after' },
  ).lean()
  return toMyDepart(doc ?? {})
}

export async function deleteTripDepart(tripId: string): Promise<void> {
  await PlanDepart.deleteMany({ tripId })
}

export async function deleteMemberDepart(tripId: string, sub: string): Promise<void> {
  await PlanDepart.deleteOne({ tripId, sub })
}
