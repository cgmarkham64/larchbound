import type { DepartItem, PlanData } from '../../types'
import type { MyDepart } from '../../../../lib/planDepart'
import type { Trip } from '../../../../types'

// Mirrors MAX_DEPART_ITEM_TEXT / MAX_DEPART_ITEMS in server/src/utils/departInput.ts.
export const MAX_ITEM_LENGTH = 120
export const MAX_ITEMS = 50
/** Mirrors MAX_TRIP_NOTES in server/src/utils/departInput.ts. */
export const MAX_TRIP_NOTES = 4000

/** Shown until the party first edits its list: jobs one person does for everyone. */
export const DEFAULT_PARTY_ITEMS: readonly DepartItem[] = [
  { id: 'trip-plan', text: 'Trip plan left with someone at home', done: false },
  { id: 'messenger', text: 'Satellite messenger tested',          done: false },
  { id: 'permits',   text: 'Permits printed or saved offline',    done: false },
]

/** Shown until someone first edits their own list: what each person does for themselves. */
export const DEFAULT_PERSONAL_ITEMS: readonly DepartItem[] = [
  { id: 'maps',    text: 'Offline maps downloaded',             done: false },
  { id: 'charged', text: 'Phone, headlamp and battery charged', done: false },
  { id: 'water',   text: 'Water bottles filled',                done: false },
]

// planStages is stored untyped, so each saved item is checked rather than trusted.
function isDepartItem(value: unknown): value is DepartItem {
  if (typeof value !== 'object' || value === null) return false
  const item: Record<string, unknown> = { ...value }
  return typeof item.id === 'string' && typeof item.text === 'string' && typeof item.done === 'boolean'
    && (item.doneBySub === undefined || typeof item.doneBySub === 'string')
}

const copyOf = (items: readonly DepartItem[]) => items.map(i => ({ ...i }))

/** The party's saved list, or the defaults if it has never been edited. An emptied list stays empty. */
export function partyItems(plan: PlanData | undefined): DepartItem[] {
  const saved: unknown = plan?.depart?.items
  return Array.isArray(saved) ? saved.filter(isDepartItem) : copyOf(DEFAULT_PARTY_ITEMS)
}

/** The caller's own saved list, or the defaults if they've never edited it. */
export function personalItems(mine: MyDepart | null | undefined): DepartItem[] {
  return mine?.items ?? copyOf(DEFAULT_PERSONAL_ITEMS)
}

/** Ticks or unticks an item. A party item records who ticked it (the server stamps the same). */
export function toggleItem(items: DepartItem[], id: string, bySub?: string): DepartItem[] {
  return items.map(i => {
    if (i.id !== id) return i
    const base = { id: i.id, text: i.text }
    return i.done ? { ...base, done: false } : { ...base, done: true, ...(bySub ? { doneBySub: bySub } : {}) }
  })
}

export const removeItem = (items: DepartItem[], id: string) => items.filter(i => i.id !== id)

/** Adds a trimmed item, or returns the list unchanged for blank text or a full list. */
export function addItem(items: DepartItem[], text: string, id: string): DepartItem[] {
  const clean = text.trim().slice(0, MAX_ITEM_LENGTH)
  return clean && items.length < MAX_ITEMS ? [...items, { id, text: clean, done: false }] : items
}

/** Who ticked a party item: "you", their name, or null if unknown (they've left the trip). */
export function tickedBy(item: DepartItem, trip: Pick<Trip, 'ownerSub' | 'ownerName' | 'sharedWith'> | undefined, mySub: string | undefined): string | null {
  const sub = item.done ? item.doneBySub : undefined
  if (!sub) return null
  if (sub === mySub) return 'you'
  if (trip && sub === trip.ownerSub) return trip.ownerName ?? null
  return trip?.sharedWith?.find(m => m.sub === sub)?.name ?? null
}
