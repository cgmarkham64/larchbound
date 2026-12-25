import { HttpError } from './routeHelpers'
import { isPlainObject } from './isPlainObject'

// Depart's "before you leave" lists: the party's (planStages.depart.items) and
// each person's own (PlanDepart.items). Mirrored in the client's departChecklist.helpers.ts.
export const MAX_DEPART_ITEMS = 50
export const MAX_TRIP_NOTES = 4000
export const MAX_DEPART_ITEM_TEXT = 120
const MAX_ID_LENGTH = 64

export interface DepartItem {
  id: string
  text: string
  done: boolean
}

/** A party item, with who ticked it — always stamped here, never taken from the client. */
export interface SharedDepartItem extends DepartItem {
  doneBySub?: string
}

function parseItem(value: unknown, index: number): DepartItem {
  if (!isPlainObject(value)) throw new HttpError(400, `Item ${index + 1} must be an object`)
  const { id, text, done } = value
  if (typeof id !== 'string' || !id || id.length > MAX_ID_LENGTH) throw new HttpError(400, `Item ${index + 1} needs an id`)
  if (typeof text !== 'string' || !text.trim()) throw new HttpError(400, `Item ${index + 1} needs text`)
  if (text.length > MAX_DEPART_ITEM_TEXT) throw new HttpError(400, `Item ${index + 1} is over ${MAX_DEPART_ITEM_TEXT} characters`)
  if (typeof done !== 'boolean') throw new HttpError(400, `Item ${index + 1}: done must be true or false`)
  return { id, text: text.trim(), done }
}

/** A checklist: at most MAX_DEPART_ITEMS items, each id once. */
export function parseDepartItems(value: unknown): DepartItem[] {
  if (!Array.isArray(value)) throw new HttpError(400, 'items must be an array')
  if (value.length > MAX_DEPART_ITEMS) throw new HttpError(400, `At most ${MAX_DEPART_ITEMS} items`)
  const items = value.map(parseItem)
  if (new Set(items.map((i) => i.id)).size !== items.length) throw new HttpError(400, 'Item ids must be unique')
  return items
}

function storedDoneBy(previous: unknown): Map<string, string> {
  const items = isPlainObject(previous) && Array.isArray(previous.items) ? previous.items : []
  return new Map(items.flatMap((i: unknown) =>
    isPlainObject(i) && i.done === true && typeof i.id === 'string' && typeof i.doneBySub === 'string' ? [[i.id, i.doneBySub]] : []))
}

export interface SharedDepart {
  items?: SharedDepartItem[]
  notes?: string
}

function parseNotes(value: unknown): string {
  if (typeof value !== 'string') throw new HttpError(400, 'notes must be text')
  if (value.length > MAX_TRIP_NOTES) throw new HttpError(400, `notes are over ${MAX_TRIP_NOTES} characters`)
  return value
}

/**
 * The shared `planStages.depart` slice: the party's checklist and trip notes.
 * Each done item keeps the person who first ticked it (or gets the caller, if
 * it's newly ticked). Anything else is dropped — emergency contacts in
 * particular are personal (PlanDepart, UserProfile) and never stored here.
 */
export function parseSharedDepart(value: unknown, previous: unknown, sub: string): SharedDepart {
  if (!isPlainObject(value)) throw new HttpError(400, 'planStages.depart must be an object')
  const doneBy = storedDoneBy(previous)
  const items = value.items === undefined ? undefined : parseDepartItems(value.items).map((item): SharedDepartItem =>
    item.done ? { ...item, doneBySub: doneBy.get(item.id) ?? sub } : item)
  return {
    ...(items ? { items } : {}),
    ...(value.notes !== undefined ? { notes: parseNotes(value.notes) } : {}),
  }
}
