// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { PackedItem } from '../../../../lib/planGear'
import type { DetectedWaterSource } from '../../../../lib/waterSources'
import { gpxCoordsToMiles } from '../route/routeStage.helpers'
import { fmtLiters, longestDryStretchMi, steppedLiters, waterCapacityLiters, waterGrams } from './waterCarry.helpers'

function packed(overrides: Partial<PackedItem> = {}): PackedItem {
  return {
    gearItemId: 'g', name: 'Bottle', category: 'water', volumeL: 1, weightGrams: 40, qty: 1, use: 'carried',
    addedForTrip: false, leftHome: false, ...overrides,
  }
}

function water(id: string, distFromStartMi: number, waypointType: DetectedWaterSource['waypointType'] = 'lots-of-water'): DetectedWaterSource {
  return {
    id, label: id, lat: 47, lon: -120, osmClass: 'spring', intermittent: false, waypointType,
    distFromStartMi, snapDistM: 10, passIndex: 1, passCount: 1,
  }
}

const coordinates: [number, number, number][] = [[-120, 47, 1000], [-120, 47.1, 1100]]
const trip = { gpxPlanned: { type: 'LineString' as const, coordinates } }
const routeMi = gpxCoordsToMiles(coordinates)

describe('water weight and steps', () => {
  it('weighs a liter at a kilogram, and steps by half liters within 0–8', () => {
    expect(waterGrams(2.5)).toBe(2500)
    expect(steppedLiters(2, 1)).toBe(2.5)
    expect(steppedLiters(0, -1)).toBe(0)
    expect(steppedLiters(8, 1)).toBe(8)
  })

  it('shows liters without float noise', () => {
    expect(fmtLiters(0.7 * 3)).toBe('2.1 L')
    expect(fmtLiters(2)).toBe('2 L')
  })
})

describe('waterCapacityLiters', () => {
  it('adds up packed water containers by quantity, skipping items left home, without a volume, or not for water', () => {
    expect(waterCapacityLiters([
      packed({ qty: 2 }),
      packed({ volumeL: 3, leftHome: true }),
      packed({ name: 'Filter', volumeL: undefined }),
      packed({ name: 'Pack', category: 'pack', volumeL: 60 }),
    ])).toBe(2)
  })
})

describe('longestDryStretchMi', () => {
  it('is null without a planned route', () => {
    expect(longestDryStretchMi(undefined, [])).toBeNull()
    expect(longestDryStretchMi({}, [water('spring', 1)])).toBeNull()
  })

  it('takes the longest gap from the trailhead, between sources, and to the end', () => {
    expect(longestDryStretchMi(trip, [water('spring', 1), water('creek', 5)])).toBeCloseTo(4)
    expect(longestDryStretchMi(trip, [water('spring', 1), water('creek', 2)])).toBeCloseTo(routeMi - 2)
  })

  it("skips sources marked dry, and is the whole route when there's no water", () => {
    expect(longestDryStretchMi(trip, [water('spring', 1), water('wash', 3, 'no-water'), water('creek', 5)])).toBeCloseTo(4)
    expect(longestDryStretchMi(trip, [])).toBeCloseTo(routeMi)
  })
})
