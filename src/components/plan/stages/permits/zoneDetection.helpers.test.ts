// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  buildAdvanceReservationProduct, buildLotteryProduct, buildSelfRegisterPermit, buildZonePermit, deriveCampNights,
  detectZoneStays, ENCHANTMENTS_ZONES, IPW_ZONES, MBSW_ZONES, nearEnchantments, nearIpw, nearMbsw,
  requireSeasonBound, routeSignature, zoneNeedId,
} from './zoneDetection.helpers'
import { toDateMs } from './criticalDates.helpers'
import type { PermitNeed, ZoneCollection, ZoneProps } from '../../../../lib/zoneGeometry'
import type { PlanRouteData } from '../../types'

type Segments = PlanRouteData['segments']
type Point = [number, number]

// Points inside real zone polygons from src/data (lat, lon).
const COLCHUCK: Point = [47.5033, -120.81961]
const CORE_ENCHANTMENTS: Point = [47.49635, -120.77478]
const ARAPAHO_BZ: Point = [40.07912, -105.69292]
const CAPITOL_LAKE: Point = [39.14188, -107.0819]
const SEATTLE: Point = [47.6062, -122.3321]
const TRAILHEAD: Point = [47.5275, -120.8209]

/** One segment per day, each ending at the given point; the last is the walk-out. */
function segments(...ends: (Point | null)[]): Segments {
  return ends.map((end, i) => ({
    n: i + 1, name: `Camp ${i + 1}`, mi: 5, gain: 1000, notes: '',
    path: end ? [TRAILHEAD, end] : undefined,
  }))
}

function zone(collection: ZoneCollection, id: string): ZoneProps {
  const found = collection.features.find((f) => f.properties.id === id)
  if (!found) throw new Error(`No zone ${id}`)
  return found.properties
}

function need(collection: ZoneCollection, id: string, dates: string[]): PermitNeed {
  const feature = collection.features.find((f) => f.properties.id === id)
  if (!feature) throw new Error(`No zone ${id}`)
  return { zone: feature, nights: dates.map((date) => ({ date, point: { lat: 0, lon: 0 } })), inSeason: true, warnings: ['Check zone'] }
}

describe('deriveCampNights', () => {
  it('camps at the end of every segment but the last, one night per day from the start date', () => {
    const camps = deriveCampNights(segments(COLCHUCK, CORE_ENCHANTMENTS, TRAILHEAD), '2026-08-10')
    expect(camps).toEqual([
      { date: '2026-08-10', point: { lat: COLCHUCK[0], lon: COLCHUCK[1] }, label: 'Camp 1' },
      { date: '2026-08-11', point: { lat: CORE_ENCHANTMENTS[0], lon: CORE_ENCHANTMENTS[1] }, label: 'Camp 2' },
    ])
  })

  it('skips a segment with no path but keeps the later nights on their own dates', () => {
    const camps = deriveCampNights(segments(null, CORE_ENCHANTMENTS, TRAILHEAD), '2026-08-10')
    expect(camps.map((c) => c.date)).toEqual(['2026-08-11'])
  })

  it('rolls dates over month ends, ignoring any time on the start date', () => {
    const camps = deriveCampNights(segments(COLCHUCK, COLCHUCK, TRAILHEAD), '2026-07-31T00:00:00.000Z')
    expect(camps.map((c) => c.date)).toEqual(['2026-07-31', '2026-08-01'])
  })

  it('has no camps on a day hike', () => {
    expect(deriveCampNights(segments(TRAILHEAD), '2026-08-10')).toEqual([])
  })
})

describe('area proximity', () => {
  it('recognises points in or near each permit area, and nowhere else', () => {
    expect([nearEnchantments(...COLCHUCK), nearIpw(...COLCHUCK), nearMbsw(...COLCHUCK)]).toEqual([true, false, false])
    expect([nearEnchantments(...ARAPAHO_BZ), nearIpw(...ARAPAHO_BZ), nearMbsw(...ARAPAHO_BZ)]).toEqual([false, true, false])
    expect([nearEnchantments(...CAPITOL_LAKE), nearIpw(...CAPITOL_LAKE), nearMbsw(...CAPITOL_LAKE)]).toEqual([false, false, true])
    expect([nearEnchantments(...SEATTLE), nearIpw(...SEATTLE), nearMbsw(...SEATTLE)]).toEqual([false, false, false])
  })
})

describe('detectZoneStays', () => {
  it('finds the zone each camp is in, one need per zone stay', () => {
    const { needs, unresolved } = detectZoneStays(segments(COLCHUCK, COLCHUCK, CORE_ENCHANTMENTS, TRAILHEAD), '2026-08-10')
    expect(needs.map((n) => [n.zone.properties.id, n.nights.map((c) => c.date), n.inSeason])).toEqual([
      ['ench-colchuck', ['2026-08-10', '2026-08-11'], true],
      ['ench-core', ['2026-08-12'], true],
    ])
    expect(unresolved).toEqual([])
  })

  it('works across permit areas', () => {
    const { needs } = detectZoneStays(segments(ARAPAHO_BZ, CAPITOL_LAKE, TRAILHEAD), '2026-08-10')
    expect(needs.map((n) => n.zone.properties.id)).toEqual(['ipw-arapaho', 'mbsw-capitol-lake'])
  })

  it('marks a stay outside the permit season', () => {
    const { needs } = detectZoneStays(segments(ARAPAHO_BZ, TRAILHEAD), '2026-10-01')
    expect(needs[0].inSeason).toBe(false)
  })

  it('leaves camps outside every zone unresolved', () => {
    const { needs, unresolved } = detectZoneStays(segments(SEATTLE, TRAILHEAD), '2026-08-10')
    expect(needs).toEqual([])
    expect(unresolved.map((c) => c.label)).toEqual(['Camp 1'])
  })

  it('has nothing to do without camps', () => {
    expect(detectZoneStays(segments(TRAILHEAD), '2026-08-10')).toEqual({ needs: [], selfRegister: [], unresolved: [] })
  })
})

describe('routeSignature', () => {
  it('changes when a camp moves or the dates shift, not otherwise', () => {
    const base = routeSignature(segments(COLCHUCK, TRAILHEAD), '2026-08-10')
    expect(routeSignature(segments(COLCHUCK, TRAILHEAD), '2026-08-10')).toBe(base)
    expect(routeSignature(segments(CORE_ENCHANTMENTS, TRAILHEAD), '2026-08-10')).not.toBe(base)
    expect(routeSignature(segments(COLCHUCK, TRAILHEAD), '2026-08-11')).not.toBe(base)
    expect(routeSignature(segments(TRAILHEAD), '2026-08-10')).toBe('')
  })
})

describe('permit products', () => {
  it('points an Enchantments stay at the advanced lottery', () => {
    const product = buildLotteryProduct(zone(ENCHANTMENTS_ZONES, 'ench-colchuck'))
    expect(product).toMatchObject({ productId: '233273', productLabel: 'Enchantments lottery', confidence: 'high' })
    expect(product.why).toContain('advanced lottery')
    expect(product.why).toContain('daily walk-up lottery')
  })

  it('falls back to the daily lottery, then to generic copy', () => {
    const colchuck = zone(ENCHANTMENTS_ZONES, 'ench-colchuck')
    expect(buildLotteryProduct({ ...colchuck, recgov: { daily_lottery: '445863' } }).productId).toBe('445863')
    expect(buildLotteryProduct({ ...colchuck, recgov: {} })).toMatchObject({
      productId: '', why: 'Overnight permits here are lottery-allocated — apply via recreation.gov.',
    })
  })

  it('points a Maroon Bells stay at its overnight reservation and mentions the fee window', () => {
    const product = buildAdvanceReservationProduct(zone(MBSW_ZONES, 'mbsw-capitol-lake'))
    expect(product).toMatchObject({ productId: '4675333', productLabel: 'Advance overnight permit' })
    expect(product.why).toContain('Capitol Lake Zone')
    expect(product.why).toContain('05-01/10-31')
  })

  it('requires a season bound before asking the AI to pick an IPW product', () => {
    expect(requireSeasonBound('06-01', 'Arapaho BZ')).toBe('06-01')
    expect(() => requireSeasonBound(undefined, 'Arapaho BZ')).toThrow('Arapaho BZ: missing permit season date')
  })
})

describe('building permits from zone stays', () => {
  const stay = need(IPW_ZONES, 'ipw-arapaho', ['2026-08-10', '2026-08-11'])

  it('ids a stay by zone and first night', () => {
    expect(zoneNeedId(stay)).toBe('zone_ipw-arapaho_2026-08-10')
  })

  it('builds a zone-nights permit with the season as critical dates', () => {
    const permit = buildZonePermit(stay, 3, { productId: '4675319', productLabel: '3-day', why: 'Short trip', confidence: 'medium' })
    expect(permit).toMatchObject({
      id: 'zone_ipw-arapaho_2026-08-10', type: 'zonenights', name: 'Arapaho BZ overnight permit', party: 3,
      url: 'https://www.recreation.gov/permits/4675319', zoneId: 'ipw-arapaho', why: 'Short trip', confidence: 'medium',
      autoDetected: true, zoneWarnings: ['Check zone'],
      zones: [{ night: 1, zone: 'Arapaho BZ', status: 'available' }, { night: 2, zone: 'Arapaho BZ', status: 'available' }],
    })
    expect(permit.criticalDates?.map((d) => [d.label, d.dateMs])).toEqual([
      ['Permit season opens', toDateMs('2026-06-01')],
      ['Permit season closes', toDateMs('2026-09-15')],
    ])
  })

  it('builds a trailhead self-registration reminder', () => {
    expect(buildSelfRegisterPermit(stay)).toMatchObject({
      id: 'zone_ipw-arapaho_2026-08-10', type: 'selfissue', name: 'Trailhead self-registration',
      agency: 'USFS Arapaho-Roosevelt NF, Boulder RD', autoDetected: true, zoneWarnings: ['Check zone'],
    })
  })
})
