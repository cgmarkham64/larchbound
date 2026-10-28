// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { clockHHMM, clockTimeIn, getSunTimes, timeZoneAt, tripSunRows } from './sun'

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

describe('timeZoneAt', () => {
  it.each([
    ['Seattle', 47.6062, -122.3321, 'America/Los_Angeles'],
    ['Indian Peaks', 40.07912, -105.69292, 'America/Denver'],
    ['Grand Canyon', 36.06, -112.14, 'America/Phoenix'],
    ['Mauna Kea', 19.82, -155.47, 'Pacific/Honolulu'],
    ['Tokyo', 35.68, 139.69, 'Asia/Tokyo'],
  ])('%s → %s', (_place, lat, lng, expected) => {
    expect(timeZoneAt(lat, lng)).toBe(expected)
  })

  it('falls back to UTC for impossible coordinates', () => {
    expect(timeZoneAt(100, 0)).toBe('UTC')
  })
})

describe('clock time at a location', () => {
  // Regression: times were longitude ÷ 15 with no daylight saving, so US summer
  // trips showed sunrise an hour early (Seattle solstice: 04:11 instead of 05:11).
  it('applies daylight saving for the date', () => {
    expect(clockHHMM(new Date('2026-06-21T12:11:00Z'), 'America/Los_Angeles')).toBe('05:11')
    expect(clockHHMM(new Date('2026-12-21T15:55:00Z'), 'America/Los_Angeles')).toBe('07:55')
  })

  it('follows real time zone rules, not longitude', () => {
    const instant = new Date('2026-07-01T12:00:00Z')
    expect(clockHHMM(instant, 'America/Denver')).toBe('06:00')
    expect(clockHHMM(instant, 'America/Phoenix')).toBe('05:00')
    expect(clockHHMM(new Date('2026-06-21T23:05:00Z'), 'Asia/Tokyo')).toBe('08:05')
  })

  it('reports midnight as hour 0', () => {
    expect(clockTimeIn(new Date('2026-06-21T07:00:00Z'), 'America/Los_Angeles')).toEqual({ hours: 0, minutes: 0 })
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
