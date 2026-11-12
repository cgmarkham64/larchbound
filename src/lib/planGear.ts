import { z } from 'zod'
import { api } from './api'
import { GEAR_CATEGORIES, GEAR_USES } from '../types'
import { DEFAULT_WATER_LITERS } from '../components/gear/gear.constants'

const sidedness = z.enum(['hard', 'soft']).optional().catch(undefined)
const weightGrams = z.number().nonnegative().nullish().catch(null).transform((v) => v ?? null)
const qty = z.number().int().min(1).catch(1)

/** An array whose bad elements are dropped one by one, rather than failing (and later overwriting) the whole list. */
function lenientArray<T extends z.ZodType>(item: T) {
  return z.array(z.unknown()).catch([]).transform((entries) => entries.flatMap((entry) => {
    const parsed = item.safeParse(entry)
    return parsed.success ? [parsed.data] : []
  }))
}

const packedItemSchema = z.object({
  gearItemId: z.string(),
  name: z.string(),
  brand: z.string().optional().catch(undefined),
  category: z.enum(GEAR_CATEGORIES).catch('other'),
  sidedness,
  /** The catalog product's volume when packed — for a water container, how much it holds. */
  volumeL: z.number().nonnegative().optional().catch(undefined),
  weightGrams,
  qty,
  use: z.enum(GEAR_USES).catch('carried'),
  addedForTrip: z.boolean().catch(false),
  leftHome: z.boolean().catch(false),
})

const packSchema = z.object({
  sourceLoadoutId: z.string().optional().catch(undefined),
  sourceLoadoutName: z.string().optional().catch(undefined),
  items: lenientArray(packedItemSchema),
  /** The most water they'll carry at once — the default for a pack saved before water was tracked. */
  waterLiters: z.number().nonnegative().catch(DEFAULT_WATER_LITERS),
  /** False for a copy made automatically from the default loadout, until its owner opens the stage. */
  reviewed: z.boolean().catch(false),
})

/** One closet item packed for this trip — name and weight as they were when it was packed. */
export type PackedItem = z.infer<typeof packedItemSchema>
/** The caller's own pack for one trip. */
export type Pack = z.infer<typeof packSchema>

const packResponseSchema = z.object({ gear: packSchema.nullable() })

const groupItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(GEAR_CATEGORIES).catch('other'),
  sidedness,
  weightGrams,
  qty,
  carriedBySub: z.string().nullish().catch(null).transform((v) => v ?? null),
  gearItemId: z.string().optional().catch(undefined),
})

/** Shared by the party; its weight counts toward whoever carries it. */
export type GroupItem = z.infer<typeof groupItemSchema>

/** The group list from a trip's stored `planStages.gear`, which may still hold the pre-rebuild stage's fields. */
export function groupItemsFrom(sharedGear: unknown): GroupItem[] {
  const parsed = z.object({ groupItems: lenientArray(groupItemSchema) }).safeParse(sharedGear)
  return parsed.success ? parsed.data.groupItems : []
}

const memberTotalsSchema = z.object({
  sub: z.string(),
  name: z.string(),
  role: z.string(),
  hasPack: z.boolean(),
  baseGrams: z.number(),
  wornGrams: z.number(),
  consumableGrams: z.number(),
  groupGrams: z.number(),
  foodGrams: z.number(),
  waterGrams: z.number().catch(0),
})

/** One person's pack weights — partners see these, never each other's items. */
export type MemberTotals = z.infer<typeof memberTotalsSchema>

/** What a pack save sends: the server fills in names and weights. */
export interface PackEntry {
  gearItemId: string
  qty: number
  use: PackedItem['use']
  leftHome: boolean
}

export async function fetchMyGear(tripId: string): Promise<Pack | null> {
  const { data } = await api.get<unknown>(`/api/trips/${tripId}/gear`)
  return packResponseSchema.parse(data).gear
}

export async function saveMyGear(tripId: string, items: PackEntry[]): Promise<void> {
  await api.put(`/api/trips/${tripId}/gear`, { items })
}

export async function saveMyWater(tripId: string, liters: number): Promise<void> {
  await api.put(`/api/trips/${tripId}/gear/water`, { liters })
}

export async function markGearReviewed(tripId: string): Promise<void> {
  await api.post(`/api/trips/${tripId}/gear/reviewed`)
}

export async function packLoadout(tripId: string, loadoutId: string): Promise<Pack> {
  const { data } = await api.post<unknown>(`/api/trips/${tripId}/gear/loadout`, { loadoutId })
  const { gear } = packResponseSchema.parse(data)
  if (!gear) throw new Error('No pack came back')
  return gear
}

export async function fetchGearParty(tripId: string): Promise<MemberTotals[]> {
  const { data } = await api.get<unknown>(`/api/trips/${tripId}/gear/party`)
  return z.object({ members: z.array(memberTotalsSchema) }).parse(data).members
}
