// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  avgElevationFt, calcDepartureRisk, daysUntil, degToCardinal, fmtClockTime, fmtShortDate, forecastTargetDate, inForecastWindow,
  isCacheValid, isGearReviewNeeded, parseClimateNormals, parseForecastDays, wmoLabel,
} from './weatherStage.helpers'
import type { WeatherForecastDay } from '../../types'
import type { WeatherTolerances } from '../../../../types/auth'
import type { RiskLevel } from './weatherStage.types'

afterEach(() => {
  vi.useRealTimers()
})

function day(date: string, overrides: Partial<WeatherForecastDay> = {}): WeatherForecastDay {
  return {
    date, highF: 70, lowF: 50, precipPct: 10, conditionCode: 0, conditionLabel: 'Clear', windMph: 5, windDir: 'N',
    ...overrides,
  }
}

describe('isCacheValid', () => {
  const HOUR = 3_600_000

  it('is valid for the same location within the TTL', () => {
    vi.useFakeTimers({ now: new Date('2026-08-01T12:00:00Z') })
    expect(isCacheValid('2026-08-01T10:00:00Z', 'Leavenworth', 'Leavenworth', 4 * HOUR)).toBe(true)
  })

  it('expires at the TTL', () => {
    vi.useFakeTimers({ now: new Date('2026-08-01T14:00:00Z') })
    expect(isCacheValid('2026-08-01T10:00:00Z', 'Leavenworth', 'Leavenworth', 4 * HOUR)).toBe(false)
  })

  it('is invalid once the location changes', () => {
    expect(isCacheValid(new Date().toISOString(), 'Leavenworth', 'Stehekin', 4 * HOUR)).toBe(false)
  })

  it('is invalid with nothing cached', () => {
    expect(isCacheValid(undefined, undefined, 'Leavenworth', 4 * HOUR)).toBe(false)
  })
})

describe('labels', () => {
  it('names known WMO codes and falls back for unknown ones', () => {
    expect(wmoLabel(95)).toBe('Thunderstorm')
    expect(wmoLabel(42)).toBe('Unknown')
  })

  it.each([[0, 'N'], [22, 'N'], [23, 'NE'], [180, 'S'], [337, 'NW'], [338, 'N'], [360, 'N'], [-90, 'W'], [450, 'E']])(
    '%d° → %s', (deg, expected) => {
      expect(degToCardinal(deg)).toBe(expected)
    },
  )
})

describe('parseClimateNormals', () => {
  it('averages temps and counts wet and snowy days', () => {
    const normals = parseClimateNormals({
      daily: {
        temperature_2m_max: [20, 30, 20, 30],
        temperature_2m_min: [0, 10, 0, 10],
        precipitation_sum: [0.4, 2, 0, 5],
        snowfall_sum: [0, 0, 0, 1],
      },
    })
    expect(normals.avgHighF).toBeCloseTo(77, 0)
    expect(normals.avgLowF).toBeCloseTo(41, 0)
    // Only days over 0.5 mm count as wet.
    expect(normals.precipPct).toBe(50)
    expect(normals.snowLikely).toBe(true)
  })

  it('needs more than 20% snowy days to call snow likely', () => {
    const daily = { temperature_2m_max: [0, 0, 0, 0, 0], temperature_2m_min: [0, 0, 0, 0, 0], precipitation_sum: [0, 0, 0, 0, 0] }
    expect(parseClimateNormals({ daily: { ...daily, snowfall_sum: [1, 0, 0, 0, 0] } }).snowLikely).toBe(false)
    expect(parseClimateNormals({ daily: { ...daily, snowfall_sum: [1, 1, 0, 0, 0] } }).snowLikely).toBe(true)
  })
})

describe('parseForecastDays', () => {
  it('converts units and labels each day', () => {
    const [d] = parseForecastDays({
      elevation: 1500,
      daily: {
        time: ['2026-08-01'], temperature_2m_max: [25], temperature_2m_min: [5],
        precipitation_probability_max: [30], weathercode: [61], windspeed_10m_max: [32], winddirection_10m_dominant: [270],
      },
    })
    expect(d).toMatchObject({ date: '2026-08-01', precipPct: 30, conditionCode: 61, conditionLabel: 'Light rain', windDir: 'W' })
    expect(d.highF).toBeCloseTo(77, 0)
    expect(d.lowF).toBeCloseTo(41, 0)
    expect(d.windMph).toBeCloseTo(20, 0)
  })
})

describe('calcDepartureRisk', () => {
  const tolerances: WeatherTolerances = {
    tempCautionF: 45, tempDelayF: 32, precipCautionPct: 40, precipDelayPct: 70, windCautionMph: 30, windDelayMph: 45,
  }
  const risk = (days: WeatherForecastDay[], tripElev: number | null = null, forecastElev: number | null = null) =>
    calcDepartureRisk(days, '2026-08-01', '2026-08-03', tripElev, forecastElev, tolerances)

  it('is low with nothing flagged', () => {
    expect(risk([day('2026-08-01')])).toEqual({ overall: 'low', factors: [] })
  })

  it('only looks at days within the trip', () => {
    expect(risk([day('2026-07-31', { lowF: 10 }), day('2026-08-04', { windMph: 60 })]).overall).toBe('low')
  })

  it.each([
    ['just warmer than caution', { lowF: 46 }, 'low'],
    ['cold at the caution line', { lowF: 45 }, 'moderate'],
    ['freezing at the delay line', { lowF: 32 }, 'high'],
    ['precip just under caution', { precipPct: 39 }, 'low'],
    ['precip at caution', { precipPct: 40 }, 'moderate'],
    ['precip just under delay', { precipPct: 69 }, 'moderate'],
    ['precip at delay', { precipPct: 70 }, 'high'],
    ['wind just under caution', { windMph: 29 }, 'low'],
    ['wind at caution', { windMph: 30 }, 'moderate'],
    ['wind at delay', { windMph: 45 }, 'high'],
  ] as const)('%s → %s', (_label, overrides, expected) => {
    expect(risk([day('2026-08-02', overrides)]).overall).toBe(expected)
  })

  it('takes the worst factor across all days', () => {
    const result = risk([day('2026-08-01', { windMph: 30 }), day('2026-08-02', { precipPct: 80 })])
    expect(result.overall).toBe('high')
    expect(result.factors.map((f) => [f.date, f.severity])).toEqual([['2026-08-01', 'moderate'], ['2026-08-02', 'high']])
  })

  it('corrects lows for elevation gained above the forecast grid cell', () => {
    // 3,000 ft above the forecast point at 3.5 °F per 1,000 ft: 50 °F → 39.5 °F.
    const result = risk([day('2026-08-01', { lowF: 50 })], 8000, 5000)
    expect(result.overall).toBe('moderate')
    expect(result.factors[0].label).toBe('Cold temps (forecast 50°F → 40°F at your elevation)')
  })

  it('makes no elevation correction when either elevation is unknown', () => {
    expect(risk([day('2026-08-01', { lowF: 50 })], 8000, null).overall).toBe('low')
  })

  it('skips checks the user has disabled', () => {
    const result = calcDepartureRisk([day('2026-08-01', { lowF: 0, windMph: 99 })], '2026-08-01', '2026-08-01', null, null,
      { ...tolerances, tempCautionF: null, tempDelayF: null, windCautionMph: null, windDelayMph: null })
    expect(result.overall).toBe('low')
  })
})

describe('isGearReviewNeeded', () => {
  it('asks for a gear review only at moderate or high risk', () => {
    const levels: (RiskLevel | null | undefined)[] = [null, undefined, 'low', 'moderate', 'high']
    expect(levels.map(isGearReviewNeeded)).toEqual([false, false, false, true, true])
  })
})

describe('avgElevationFt', () => {
  it('averages the planned route, ignoring zero elevations', () => {
    const trip = { gpxPlanned: { coordinates: [[0, 0, 1000], [0, 0, 0], [0, 0, 2000]] as [number, number, number][] } }
    expect(avgElevationFt(trip)).toBeCloseTo(4921, 0)
  })

  it('falls back to the first recorded track', () => {
    const trip = { gpxTracks: [{ track: { coordinates: [[0, 0, 1000]] as [number, number, number][] } }] }
    expect(avgElevationFt(trip)).toBeCloseTo(3281, 0)
  })

  it('is unknown without elevation data', () => {
    expect(avgElevationFt({})).toBeNull()
    expect(avgElevationFt({ gpxPlanned: { coordinates: [[0, 0, 0]] } })).toBeNull()
  })
})

describe('forecast window', () => {
  it('counts whole days until departure', () => {
    vi.useFakeTimers({ now: new Date('2026-08-01T09:00:00') })
    expect(daysUntil('2026-08-15')).toBe(14)
    expect(inForecastWindow('2026-08-15')).toBe(true)
    expect(inForecastWindow('2026-08-16')).toBe(false)
  })
})

describe('forecastTargetDate', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  // Regression: the start date was read as UTC midnight, so anywhere west of UTC
  // showed the day before; and 14 × 24 h across a DST change could too.
  it.each(['America/Los_Angeles', 'America/New_York', 'UTC', 'Asia/Tokyo'])('is 14 calendar days before departure in %s', (tz) => {
    vi.stubEnv('TZ', tz)
    expect(forecastTargetDate('2026-08-15')).toBe('Aug 1')
    expect(forecastTargetDate('2026-03-15')).toBe('Mar 1')
    expect(forecastTargetDate('2026-11-10')).toBe('Oct 27')
  })
})

describe('display formatting', () => {
  it('formats a date-only string as that local day', () => {
    expect(fmtShortDate('2026-08-01')).toBe('Aug 1')
  })

  it('shows 12-hour clock time in the trip location time zone', () => {
    expect(fmtClockTime(new Date('2026-08-01T13:05:00Z'), 'America/Los_Angeles')).toBe('6:05 AM')
    expect(fmtClockTime(new Date('2026-08-01T19:00:00Z'), 'America/Los_Angeles')).toBe('12:00 PM')
    expect(fmtClockTime(new Date('2026-08-01T07:00:00Z'), 'America/Los_Angeles')).toBe('12:00 AM')
    expect(fmtClockTime(new Date('2026-08-02T03:30:00Z'), 'America/Denver')).toBe('9:30 PM')
  })
})
