// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { derivePermitNeeds, zoneAt, zoneCollectionSchema, zonesAlongRoute, type CampNight, type ZoneCollection, type ZoneFeature, type ZoneProps } from './zoneGeometry'
import { MBSW_ZONES } from '../components/plan/stages/permits/zoneDetection.helpers'
import enchantmentsZonesRaw from '../data/enchantments_zones.json'
import ipwZonesRaw from '../data/ipw_zones.json'
import mbswZonesRaw from '../data/mbsw_zones.json'

// Synthetic square zones near 47°N. 0.01° of latitude ≈ 1.1 km.
const LAT = 47
const LON = -120

function props(id: string, overrides: Partial<ZoneProps> = {}): ZoneProps {
  return {
    id, name: `${id} Zone`, wilderness: 'test', agency: 'USFS', acres: 1000,
    campfires_allowed: true, camping_allowed: true, camping_closure: null, designated_sites_only: false,
    bear_canister_required: false, overnight_permit: { required: true, season_start: '06-01', season_end: '09-15' },
    recgov: {}, accuracy_note: '', ...overrides,
  }
}

function square(minLat: number, minLon: number, size: number): number[][] {
  return [[minLon, minLat], [minLon + size, minLat], [minLon + size, minLat + size], [minLon, minLat + size], [minLon, minLat]]
}

function zone(id: string, rings: number[][][], overrides: Partial<ZoneProps> = {}): ZoneFeature {
  return { type: 'Feature', properties: props(id, overrides), geometry: { type: 'Polygon', coordinates: rings } }
}

// A: 47.00–47.02 with a hole at 47.008–47.012. B: directly north, 47.02–47.04.
const A = zone('a', [square(LAT, LON, 0.02), square(LAT + 0.008, LON + 0.008, 0.004)])
const B = zone('b', [square(LAT + 0.02, LON, 0.02)])
const ZONES: ZoneCollection = { type: 'FeatureCollection', features: [A, B] }

const at = (lat: number, lon = LON + 0.005) => ({ lat, lon })
const camp = (date: string, lat: number, lon = LON + 0.005): CampNight => ({ date, point: at(lat, lon) })

describe('zoneAt', () => {
  it('finds the containing zone, flagging points near its edge', () => {
    expect(zoneAt(at(LAT + 0.005), ZONES)).toMatchObject({ zone: A, nearBoundary: false })
    expect(zoneAt(at(LAT + 0.0003), ZONES)).toMatchObject({ zone: A, nearBoundary: true })
  })

  it('treats a hole as outside the zone', () => {
    expect(zoneAt(at(LAT + 0.01, LON + 0.01), ZONES).zone).toBeNull()
  })

  it('snaps a point just outside to the nearest zone, as near-boundary', () => {
    const hit = zoneAt(at(LAT - 0.0003), ZONES)
    expect(hit.zone).toBe(A)
    expect(hit.nearBoundary).toBe(true)
    expect(hit.distanceM).toBeCloseTo(33, -1)
  })

  it('finds nothing well away from every zone', () => {
    const hit = zoneAt(at(LAT - 0.01), ZONES)
    expect(hit).toMatchObject({ zone: null, nearBoundary: false })
    expect(hit.distanceM).toBeGreaterThan(1000)
  })
})

describe('zonesAlongRoute', () => {
  it('lists each zone a route passes through once, in order', () => {
    const route: [number, number][] = [
      [LAT + 0.005, LON + 0.005], [LAT + 0.025, LON + 0.005], [LAT - 0.01, LON + 0.005], [LAT + 0.005, LON + 0.005],
    ]
    expect(zonesAlongRoute(route, ZONES).map((z) => z.properties.id)).toEqual(['a', 'b'])
  })
})

describe('derivePermitNeeds', () => {
  it('groups consecutive nights in one zone into a stay, whatever order the camps arrive in', () => {
    const { needs } = derivePermitNeeds([camp('2026-08-12', LAT + 0.025), camp('2026-08-10', LAT + 0.005), camp('2026-08-11', LAT + 0.006)], ZONES)
    expect(needs.map((n) => [n.zone.properties.id, n.nights.map((c) => c.date)])).toEqual([
      ['a', ['2026-08-10', '2026-08-11']],
      ['b', ['2026-08-12']],
    ])
  })

  it('starts a new stay after a night outside every zone', () => {
    const { needs, unresolved } = derivePermitNeeds([camp('2026-08-10', LAT + 0.005), camp('2026-08-11', LAT - 0.01), camp('2026-08-12', LAT + 0.005)], ZONES)
    expect(needs.map((n) => n.nights.length)).toEqual([1, 1])
    expect(unresolved.map((c) => c.date)).toEqual(['2026-08-11'])
  })

  it('marks whether any night falls in the permit season', () => {
    const inSeason = derivePermitNeeds([camp('2026-09-15', LAT + 0.005)], ZONES).needs[0]
    const outOfSeason = derivePermitNeeds([camp('2026-09-16', LAT + 0.005)], ZONES).needs[0]
    expect([inSeason.inSeason, outOfSeason.inSeason]).toEqual([true, false])
  })

  it('warns about a camp near a zone boundary', () => {
    const [need] = derivePermitNeeds([camp('2026-08-10', LAT + 0.0003)], ZONES).needs
    expect(need.warnings[0]).toMatch(/^2026-08-10: camp is within ~\d+ m of a zone boundary — verify zone before booking$/)
  })

  it('warns about zone rules, closures first', () => {
    const strict = zone('strict', [square(LAT, LON, 0.02)], {
      camping_allowed: false, camping_closure: '05-01/11-30', designated_sites_only: true, bear_canister_required: true,
      campfires_allowed: false, campfire_note: 'No fires above 10,000 ft', dogs_allowed: false, group_size_max: 8,
    })
    const [need] = derivePermitNeeds([camp('2026-08-10', LAT + 0.01, LON + 0.01)], { type: 'FeatureCollection', features: [strict] }).needs
    expect(need.warnings).toEqual([
      'strict Zone is CLOSED to camping (05-01/11-30) — move this camp',
      'strict Zone: camping only at designated sites',
      'strict Zone: bear canister required',
      'No fires above 10,000 ft',
      'strict Zone: no dogs',
      'strict Zone: max group size 8',
    ])
  })

  it('notes when one core permit covers several zones of the stay', () => {
    const core = { type: 'FeatureCollection' as const, features: [
      zone('a', [square(LAT, LON, 0.02)], { core_permit_valid_here: true }),
      zone('b', [square(LAT + 0.02, LON, 0.02)], { core_permit_valid_here: true }),
    ] }
    const { needs } = derivePermitNeeds([camp('2026-08-10', LAT + 0.01), camp('2026-08-11', LAT + 0.03)], core)
    expect(needs.every((n) => n.warnings.some((w) => w.startsWith('A single core permit covers camping in any of: a Zone, b Zone')))).toBe(true)
  })

  it('routes zones without a bookable permit to self-registration', () => {
    const selfReg = zone('wild', [square(LAT, LON, 0.02)], { permit_required: false })
    const { needs, selfRegister } = derivePermitNeeds([camp('2026-08-10', LAT + 0.01, LON + 0.01)], { type: 'FeatureCollection', features: [selfReg] })
    expect(needs).toEqual([])
    expect(selfRegister.map((n) => n.zone.properties.id)).toEqual(['wild'])
  })

  // Regression: zoneAt returned the first containing feature, so a self-register boundary
  // listed before the zones inside it swallowed every camp.
  it('prefers a real zone over a self-register boundary that also contains the camp, in any order', () => {
    const boundary = zone('wild', [square(LAT - 0.1, LON - 0.1, 0.3)], { permit_required: false })
    const withBoundaryFirst: ZoneCollection = { type: 'FeatureCollection', features: [boundary, A, B] }
    expect(zoneAt(at(LAT + 0.005), withBoundaryFirst).zone).toBe(A)
    expect(zoneAt(at(LAT - 0.05), withBoundaryFirst).zone).toBe(boundary)
  })

  it('matches real Maroon Bells zones before the wilderness boundary, whatever the data order', () => {
    const boundaryFirst: ZoneCollection = { ...MBSW_ZONES, features: [...MBSW_ZONES.features].reverse() }
    for (const zones of [MBSW_ZONES, boundaryFirst]) {
      const inCapitolLake = derivePermitNeeds([{ date: '2026-08-10', point: { lat: 39.14188, lon: -107.0819 } }], zones)
      expect(inCapitolLake.needs.map((n) => n.zone.properties.id)).toEqual(['mbsw-capitol-lake'])

      const boundaryOnly = derivePermitNeeds([{ date: '2026-08-10', point: { lat: 39.15432, lon: -107.02703 } }], zones)
      expect(boundaryOnly.selfRegister.map((n) => n.zone.properties.id)).toEqual(['mbsw-wilderness-self-register'])
    }
  })
})

describe('zoneCollectionSchema', () => {
  it.each([
    ['ipw_zones', ipwZonesRaw], ['enchantments_zones', enchantmentsZonesRaw], ['mbsw_zones', mbswZonesRaw],
  ])('accepts the bundled %s.json', (_file, raw) => {
    // Asserting on the issues, not `success`, puts the offending fields in the failure message.
    expect(zoneCollectionSchema.safeParse(raw).error?.issues).toBeUndefined()
  })

  it('rejects a zone with a missing or mistyped field', () => {
    const good: ZoneCollection = { type: 'FeatureCollection', features: [A] }
    expect(zoneCollectionSchema.safeParse(good).success).toBe(true)
    const noName: Partial<ZoneProps> = { ...A.properties }
    delete noName.name
    const broken = [
      { ...A, properties: noName },
      { ...A, properties: { ...A.properties, camping_allowed: 'yes' } },
      { ...A, properties: { ...A.properties, overnight_permit: { required: true, allocation: 'raffle' } } },
      { ...A, geometry: { type: 'Polygon', coordinates: [[['-120', '47']]] } },
    ]
    for (const feature of broken) {
      expect(zoneCollectionSchema.safeParse({ type: 'FeatureCollection', features: [feature] }).success).toBe(false)
    }
  })
})
