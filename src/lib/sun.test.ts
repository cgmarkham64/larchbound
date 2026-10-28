// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { getSunTimes, localSolarHHMM, tripSunRows } from './sun'

const MINUTE_MS = 60_000

function minutesApart(a: Date, b: Date): number {
  return Math.abs(a.getTime() - b.getTime()) / MINUTE_MS
}

describe('getSunTimes', () => {
  it('matches published Seattle times at the summer solstice, within a few minutes', () => {
    // NOAA: sunrise 05:11 PDT (12:11 UTC), sunset 21:11 PDT (04:11 UTC next day).
    const { sunrise, sunset, daylightHours } = getSunTimes(47.6062, -122.3321, new Date('2026-06-21T12:00:00Z'))
    expect(minutesApart(sunrise, new Date('2026-06-21T12:11:00Z'))).toBeLessThan(5)
    expect(minutesApart(sunset, new Date('2026-06-22T04:11:00Z'))).toBeLessThan(5)
    expect(daylightHours).toBeCloseTo(16, 0)
  })

  it('gives about 12 hours of daylight on the equator at the equinox', () => {
    expect(getSunTimes(0, 0, new Date('2026-03-20T12:00:00Z')).daylightHours).toBeCloseTo(12.1, 0)
  })

  it('reports polar night and midnight sun', () => {
    expect(getSunTimes(80, 0, new Date('2026-12-21T12:00:00Z')).daylightHours).toBe(0)
    expect(getSunTimes(80, 0, new Date('2026-06-21T12:00:00Z')).daylightHours).toBe(24)
  })
})

describe('localSolarHHMM', () => {
  // Approximates local time from longitude alone (lng / 15 hours), with no daylight saving.
  it('shifts UTC by whole hours of longitude', () => {
    expect(localSolarHHMM(new Date('2026-06-21T12:11:00Z'), -122.3)).toBe('04:11')
    expect(localSolarHHMM(new Date('2026-06-21T23:05:00Z'), 139.7)).toBe('08:05')
  })
})

describe('tripSunRows', () => {
  it('returns one row per day, inclusive', () => {
    const rows = tripSunRows(47.6, -122.3, '2026-08-10', '2026-08-14')
    expect(rows).toHaveLength(5)
    expect(rows[0].date.toISOString()).toBe('2026-08-10T12:00:00.000Z')
    expect(rows[4].date.toISOString()).toBe('2026-08-14T12:00:00.000Z')
    expect(rows[4].daylightHours).toBeLessThan(rows[0].daylightHours)
  })

  it('returns nothing when the end is before the start', () => {
    expect(tripSunRows(47.6, -122.3, '2026-08-14', '2026-08-10')).toEqual([])
  })
})
