import { isPlainObject } from './isPlainObject'

/** A trip's stored `planStages.gear`, read loosely: a trip saved before the rebuild may hold anything there. */
export function sharedGearOf(trip: Record<string, unknown>): unknown {
  return isPlainObject(trip.planStages) ? trip.planStages.gear : undefined
}

/** Closet items the party's group gear came from — they're not in anyone's own pack too. */
export function groupGearItemIds(sharedGear: unknown): Set<string> {
  const items = isPlainObject(sharedGear) && Array.isArray(sharedGear.groupItems) ? sharedGear.groupItems : []
  return new Set(items.flatMap((item) => (isPlainObject(item) && typeof item.gearItemId === 'string' ? [item.gearItemId] : [])))
}
