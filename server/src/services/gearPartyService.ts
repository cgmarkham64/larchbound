import { PlanGear } from '../models/PlanGear'
import { PlanFood } from '../models/PlanFood'
import { UserProfile } from '../models/UserProfile'
import { isPlainObject } from '../utils/isPlainObject'
import { foodWeightGrams } from '../utils/foodWeight'
import { groupGramsByCarrier, packTotals, type PackTotals } from '../utils/packTotals'
import { normalizeShared, type TripLean } from './tripService'

const OWNER_ROLE = 'owner'
const UNKNOWN_NAME = 'Unknown'

export interface MemberTotals extends PackTotals {
  sub: string
  name: string
  role: string
  /** False until they've opened the Gear stage or picked a loadout. */
  hasPack: boolean
  groupGrams: number
  foodGrams: number
}

function membersOf(trip: TripLean): Array<{ sub: string; role: string }> {
  return [{ sub: trip.ownerSub, role: OWNER_ROLE }, ...normalizeShared(trip.sharedWith)]
}

function sharedGearOf(trip: TripLean): unknown {
  return isPlainObject(trip.planStages) ? trip.planStages.gear : undefined
}

async function namesBySub(subs: string[]): Promise<Map<string, string>> {
  const users = await UserProfile.find({ sub: { $in: subs } }).select('sub name').lean()
  return new Map(users.map((u) => [u.sub, u.name ?? UNKNOWN_NAME]))
}

/**
 * Each member's pack weights — base, worn, consumable, the group gear they
 * carry, and their food. Totals only: nobody sees another person's items or meals.
 */
export async function partyTotals(trip: TripLean): Promise<MemberTotals[]> {
  const members = membersOf(trip)
  const subs = members.map((m) => m.sub)
  const [packs, foods, names] = await Promise.all([
    PlanGear.find({ tripId: trip._id, sub: { $in: subs } }).lean(),
    PlanFood.find({ tripId: trip._id, sub: { $in: subs } }).lean(),
    namesBySub(subs),
  ])
  const groupGrams = groupGramsByCarrier(sharedGearOf(trip))
  return members.map(({ sub, role }) => {
    const pack = packs.find((p) => p.sub === sub)
    return {
      sub,
      name: names.get(sub) ?? UNKNOWN_NAME,
      role,
      hasPack: Boolean(pack),
      ...packTotals(pack?.items ?? []),
      groupGrams: groupGrams.get(sub) ?? 0,
      foodGrams: foodWeightGrams(foods.find((f) => f.sub === sub)?.data),
    }
  })
}
