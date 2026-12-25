import type { EmergencyContact } from '../../lib/contacts'

/** A usual contact comes from the account (every trip); a trip contact belongs to one trip. */
export type ContactScope = 'usual' | 'trip'

export interface ShownContact extends EmergencyContact {
  scope: ContactScope
}

export interface TripContactSources {
  usual: EmergencyContact[]
  tripContacts: EmergencyContact[]
  hiddenContactIds: string[]
}

/** What a trip shows: the usual contacts it hasn't left off (always current), then its own. */
export function shownContacts({ usual, tripContacts, hiddenContactIds }: TripContactSources): ShownContact[] {
  const hidden = new Set(hiddenContactIds)
  return [
    ...usual.filter(c => !hidden.has(c.id)).map(c => ({ ...c, scope: 'usual' as const })),
    ...tripContacts.map(c => ({ ...c, scope: 'trip' as const })),
  ]
}

/** The usual contacts this trip leaves off. */
export function hiddenContacts({ usual, hiddenContactIds }: TripContactSources): EmergencyContact[] {
  const hidden = new Set(hiddenContactIds)
  return usual.filter(c => hidden.has(c.id))
}

export const replaceContact = (list: EmergencyContact[], next: EmergencyContact) => list.map(c => c.id === next.id ? next : c)
export const withoutContact = (list: EmergencyContact[], id: string) => list.filter(c => c.id !== id)
export const withoutId = (ids: string[], id: string) => ids.filter(i => i !== id)
export const withId = (ids: string[], id: string) => ids.includes(id) ? ids : [...ids, id]
