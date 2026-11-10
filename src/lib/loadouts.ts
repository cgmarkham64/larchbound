import { z } from 'zod'
import { api } from './api'
import { GEAR_USES } from '../types'

const entrySchema = z.object({
  gearItemId: z.string(),
  qty: z.number().int().min(1).catch(1),
  use: z.enum(GEAR_USES).catch('carried'),
})

/** Bad entries are dropped one by one rather than failing the whole loadout. */
const entriesSchema = z.array(z.unknown()).catch([]).transform((entries) => entries.flatMap((entry) => {
  const parsed = entrySchema.safeParse(entry)
  return parsed.success ? [parsed.data] : []
}))

export const loadoutSchema = z.object({
  _id: z.string(),
  name: z.string(),
  description: z.string().nullish().transform((v) => v ?? null),
  isDefault: z.boolean().catch(false),
  items: entriesSchema,
  createdAt: z.string().catch(''),
})

/** A named set of the caller's closet items; entries are joined with the closet for names and weights. */
export type Loadout = z.infer<typeof loadoutSchema>
export type LoadoutEntry = z.infer<typeof entrySchema>

export interface LoadoutInput {
  name?: string
  /** null clears it. */
  description?: string | null
  items?: LoadoutEntry[]
  isDefault?: boolean
}

export async function fetchLoadouts(): Promise<Loadout[]> {
  const { data } = await api.get<unknown>('/api/loadouts')
  return z.array(loadoutSchema).parse(data)
}

export async function createLoadout(input: LoadoutInput & { name: string }): Promise<Loadout> {
  const { data } = await api.post<unknown>('/api/loadouts', input)
  return loadoutSchema.parse(data)
}

export async function updateLoadout(id: string, input: LoadoutInput): Promise<Loadout> {
  const { data } = await api.put<unknown>(`/api/loadouts/${id}`, input)
  return loadoutSchema.parse(data)
}

export async function deleteLoadout(id: string): Promise<void> {
  await api.delete(`/api/loadouts/${id}`)
}
