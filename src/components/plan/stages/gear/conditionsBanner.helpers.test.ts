// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { PlanWeatherData } from '../../types'
import { conditionsCopy, flaggedConditions, joinConditions } from './conditionsBanner.helpers'

type Factor = NonNullable<PlanWeatherData['departureFactors']>[number]

function factor(kind: Factor['kind'], severity: Factor['severity'] = 'moderate', date = '2026-08-01'): Factor {
  return { date, label: 'x', severity, kind }
}

describe('flaggedConditions', () => {
  it('names each kind once, at its worst severity across days, cold → rain → wind', () => {
    const factors = [factor('wind'), factor('cold'), factor('cold', 'high', '2026-08-02'), factor('cold', 'moderate', '2026-08-03')]
    expect(flaggedConditions(factors)).toEqual(['freezing nights', 'strong wind'])
  })

  it('skips factors saved before they recorded a kind', () => {
    expect(flaggedConditions([factor(undefined, 'high')])).toEqual([])
    expect(flaggedConditions(undefined)).toEqual([])
  })
})

describe('joinConditions', () => {
  it('joins with commas and a final "and"', () => {
    expect(joinConditions(['a'])).toBe('a')
    expect(joinConditions(['a', 'b'])).toBe('a and b')
    expect(joinConditions(['a', 'b', 'c'])).toBe('a, b and c')
  })
})

describe('conditionsCopy', () => {
  const coldAndRain = [factor('cold'), factor('precip')]

  it('names the flagged conditions on a moderate departure', () => {
    expect(conditionsCopy('moderate', coldAndRain, false)).toEqual({
      headline: 'Weather flags cold nights and likely rain on your dates.', detail: 'Make sure your pack is ready.',
    })
  })

  it('says to delay on a high-risk departure, then what to pack for', () => {
    expect(conditionsCopy('high', [factor('cold', 'high'), factor('wind')], false)).toEqual({
      headline: 'Weather says to delay your start.', detail: 'If you go anyway, pack for freezing nights and strong wind.',
    })
  })

  it('falls back to the forecast when the factors have no kind', () => {
    expect(conditionsCopy('moderate', [factor(undefined)], false).headline).toBe('Weather flags rough conditions on your dates.')
    expect(conditionsCopy('high', [], false).detail).toBe('If you go anyway, pack for the forecast.')
  })

  it('settles to one line once the gear is adjusted', () => {
    expect(conditionsCopy('high', coldAndRain, true)).toEqual({ headline: 'Gear adjusted for cold nights and likely rain.', detail: '' })
  })
})
