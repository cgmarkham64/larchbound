import { z } from 'zod'
import { api } from './api'
import { emergencyContactSchema, type EmergencyContact } from './contacts'
import type { DepartItem } from '../components/plan/types'

const departItemSchema = z.object({ id: z.string(), text: z.string(), done: z.boolean() })

/** The caller's own Depart record for a trip; the whole thing is `null` until they first save any of it. */
export interface MyDepart {
  /** null until they first edit their list (the defaults are shown). */
  items: DepartItem[] | null
  /** Contacts for this trip only. */
  tripContacts: EmergencyContact[]
  /** Their usual contacts left off this trip. */
  hiddenContactIds: string[]
}

export const EMPTY_MY_DEPART: MyDepart = { items: null, tripContacts: [], hiddenContactIds: [] }

const myDepartResponseSchema = z.object({
  depart: z.object({
    items: z.array(departItemSchema).nullable(),
    tripContacts: z.array(emergencyContactSchema),
    hiddenContactIds: z.array(z.string()),
  }).nullable(),
})

export async function fetchMyDepart(tripId: string): Promise<MyDepart | null> {
  const { data } = await api.get<unknown>(`/api/trips/${tripId}/depart`)
  return myDepartResponseSchema.parse(data).depart
}

/** Saves only the parts given; the server leaves the rest alone. */
export async function saveMyDepart(tripId: string, patch: Partial<MyDepart>): Promise<void> {
  const items = patch.items?.map(({ id, text, done }) => ({ id, text, done }))
  await api.put(`/api/trips/${tripId}/depart`, { ...patch, ...(items ? { items } : {}) })
}
