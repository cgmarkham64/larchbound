import type { ChecklistEntry } from '../../stageChecklists'
import type { ResupplyStop } from '../../types'

export const MEALS_LOCKED_ITEM = 'Trail meals locked'

export interface FoodChecklistInput {
  targets: { calories?: string; protein?: string } | undefined
  /** Waypoint ids of the trip's resupply stops. */
  resupplyWaypointIds: string[]
  resupplyStops: Pick<ResupplyStop, 'id' | 'status'>[]
  bearCanNeed: string | undefined
  mealsLocked: boolean
}

const isSet = (value: string | undefined) => (value ?? '').trim() !== ''

function allStopsShipped({ resupplyWaypointIds, resupplyStops }: FoodChecklistInput) {
  return resupplyWaypointIds.every(id => resupplyStops.find(s => s.id === id)?.status === 'shipped')
}

/**
 * The Food stage checklist, shared by the stage's own rail and the plan overview.
 * Resupply is opt-in — most trips under a week carry all their food — so its item
 * only appears once the route has a resupply stop.
 */
export function foodChecklistItems(input: FoodChecklistInput): ChecklistEntry[] {
  const hasResupply = input.resupplyWaypointIds.length > 0
  return [
    { text: 'Daily calories set', done: isSet(input.targets?.calories) },
    { text: 'Protein target',     done: isSet(input.targets?.protein) },
    ...(hasResupply ? [{ text: 'Resupply confirmed', done: allStopsShipped(input) }] : []),
    { text: 'Bear-can need set',  done: isSet(input.bearCanNeed) },
    { text: MEALS_LOCKED_ITEM,    done: input.mealsLocked },
  ]
}
