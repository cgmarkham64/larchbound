import type { PackedItem } from '../../../../lib/planGear'
import type { DetectedWaterSource } from '../../../../lib/waterSources'
import type { Trip } from '../../../../types'
import { MAX_WATER_LITERS, WATER_GRAMS_PER_LITER, WATER_STEP_LITERS } from '../../../gear/gear.constants'
import { buildWaterEntries, gpxCoordsToMiles } from '../route/routeStage.helpers'

const ROUTE_START_MI = 0
// Container volumes like 0.7 L add up to float noise; a tenth of a liter is plenty.
const LITER_DECIMALS = 1

export const waterGrams = (liters: number) => liters * WATER_GRAMS_PER_LITER

export const fmtLiters = (liters: number) => `${Number(liters.toFixed(LITER_DECIMALS))} L`

/** One step up or down, kept within 0 and MAX_WATER_LITERS. */
export const steppedLiters = (liters: number, direction: 1 | -1) =>
  Math.min(MAX_WATER_LITERS, Math.max(0, liters + direction * WATER_STEP_LITERS))

/**
 * How much the packed water containers hold: the volume of each water item
 * going on this trip. Filters and tablets have no volume, so they add nothing.
 */
export const waterCapacityLiters = (items: PackedItem[]) =>
  items
    .filter((i) => !i.leftHome && i.category === 'water' && i.volumeL !== undefined)
    .reduce((sum, i) => sum + (i.volumeL ?? 0) * i.qty, 0)

/**
 * The longest stretch of the planned route between places to fill up — the
 * trailhead to the first source, between sources, and the last one to the end.
 * Null without a planned route. Sources marked as having no water don't count.
 */
export function longestDryStretchMi(
  trip: Pick<Trip, 'gpxPlanned' | 'waypoints'> | undefined,
  detectedWater: DetectedWaterSource[],
): number | null {
  const coords = trip?.gpxPlanned?.coordinates
  if (!coords || coords.length < 2) return null
  const sources = buildWaterEntries(detectedWater, trip?.waypoints, coords)
    .filter((w) => w.waypointType !== 'no-water')
    .map((w) => w.distFromStartMi)
  const stops = [ROUTE_START_MI, ...sources, gpxCoordsToMiles(coords)]
  return stops.slice(1).reduce((longest, mi, i) => Math.max(longest, mi - (stops[i] ?? ROUTE_START_MI)), 0)
}
