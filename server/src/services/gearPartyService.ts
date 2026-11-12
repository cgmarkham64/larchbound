import { PlanGear } from '../models/PlanGear'
import { PlanFood } from '../models/PlanFood'
import { foodWeightGrams } from '../utils/foodWeight'
import { sharedGearOf } from '../utils/sharedGear'
import { groupGramsByCarrier, packTotals, waterGrams, type PackTotals } from '../utils/packTotals'
import { DEFAULT_WATER_LITERS } from '../utils/gearConstants'
import { populateTripUsers, type TripLean } from './tripService'

const OWNER_ROLE = 'owner'

export interface MemberTotals extends PackTotals {
  sub: string
  name: string
  role: string
  /** False until they've opened the Gear stage or picked a loadout. */
  hasPack: boolean
  groupGrams: number
  foodGrams: number
  waterGrams: number
}

/** The owner first, then each collaborator — with their names, as the trip itself shows them. */
async function membersOf(trip: TripLean): Promise<Array<{ sub: string; name: string; role: string }>> {
  const { ownerName, sharedWith } = await populateTripUsers(trip)
  return [{ sub: trip.ownerSub, name: ownerName, role: OWNER_ROLE }, ...sharedWith]
}

function bySub<T extends { sub: string }>(rows: T[]): Map<string, T> {
  return new Map(rows.map((row) => [row.sub, row]))
}

/**
 * Each member's pack weights — base, worn, consumable, the group gear they
 * carry, their food and their water. Totals only: nobody sees another person's items or meals.
 */
export async function partyTotals(trip: TripLean): Promise<MemberTotals[]> {
  const members = await membersOf(trip)
  const subs = members.map((m) => m.sub)
  const [packs, foods] = await Promise.all([
    PlanGear.find({ tripId: trip._id, sub: { $in: subs } }).lean().then(bySub),
    PlanFood.find({ tripId: trip._id, sub: { $in: subs } }).lean().then(bySub),
  ])
  const groupGrams = groupGramsByCarrier(sharedGearOf(trip))
  return members.map(({ sub, name, role }) => {
    const pack = packs.get(sub)
    return {
      sub,
      name,
      role,
      hasPack: Boolean(pack),
      ...packTotals(pack?.items ?? []),
      groupGrams: groupGrams.get(sub) ?? 0,
      foodGrams: foodWeightGrams(foods.get(sub)?.data),
      // No pack, no water; a pack saved before water was tracked carries the default.
      waterGrams: pack ? waterGrams(pack.waterLiters ?? DEFAULT_WATER_LITERS) : 0,
    }
  })
}
