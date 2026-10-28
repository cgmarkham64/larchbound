// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  buildFilterValues, formatDateRange, hasActiveFilters, INITIAL_SIMPLE_FILTERS, initialDistElevFilters, matchesFilters,
  resolveDistElevFilters, shouldShowResultCount, sortTrips, toggleStatusValue,
} from './tripSidebar.helpers'
import { makeTrip } from '../../test/factories'
import type { DistElevRange, TripFilterValues } from './tripSidebar.types'

const ME = 'me-sub'

function filters(overrides: Partial<TripFilterValues> = {}, distElev: Partial<DistElevRange> = {}): TripFilterValues {
  return {
    ...buildFilterValues(INITIAL_SIMPLE_FILTERS, initialDistElevFilters('imperial'), 'imperial'),
    ...overrides,
    distElev: { minMiles: '', maxMiles: '', minElev: '', maxElev: '', ...distElev },
  }
}

describe('formatDateRange', () => {
  it('formats both ends as local dates', () => {
    expect(formatDateRange('2026-08-10T00:00:00.000Z', '2026-08-14T00:00:00.000Z')).toBe('Aug 10, 2026 – Aug 14, 2026')
  })
})

describe('sortTrips', () => {
  it('puts trips under way first, then upcoming by start date, then finished newest first', () => {
    const trips = [
      makeTrip({ title: 'old done', status: 'complete', startDate: '2025-07-01', endDate: '2025-07-03' }),
      makeTrip({ title: 'later plan', status: 'planning', startDate: '2026-09-01' }),
      makeTrip({ title: 'on trail', status: 'on-trail', startDate: '2026-07-01' }),
      makeTrip({ title: 'soon', status: 'ready', startDate: '2026-08-01' }),
      makeTrip({ title: 'recent done', status: 'complete', startDate: '2026-06-01', endDate: '2026-06-03' }),
      makeTrip({ title: 'no status', status: undefined, startDate: '2024-01-01', endDate: '2024-01-02' }),
    ]
    expect(sortTrips(trips).map((t) => t.title)).toEqual(['on trail', 'soon', 'later plan', 'recent done', 'old done', 'no status'])
  })

  it('handles no trips without mutating the input', () => {
    expect(sortTrips(undefined)).toEqual([])
    const trips = [makeTrip({ status: 'complete' }), makeTrip({ status: 'on-trail' })]
    const before = [...trips]
    sortTrips(trips)
    expect(trips).toEqual(before)
  })
})

describe('matchesFilters', () => {
  const trip = makeTrip({
    title: 'Enchantments Traverse', location: 'Leavenworth, WA', ownerSub: ME, status: 'planning',
    startDate: '2026-08-10T00:00:00.000Z', endDate: '2026-08-14T00:00:00.000Z', distanceMiles: 18, elevationGainFt: 4500,
  })
  const matches = (values: TripFilterValues, t = trip) => matchesFilters(t, values, ME)

  it('matches everything with no filters', () => {
    expect(matches(filters())).toBe(true)
  })

  it('searches title and location, ignoring case and padding', () => {
    expect(matches(filters({ search: '  traverse ' }))).toBe(true)
    expect(matches(filters({ search: 'LEAVENWORTH' }))).toBe(true)
    expect(matches(filters({ search: 'whitney' }))).toBe(false)
  })

  it('filters by ownership', () => {
    const shared = makeTrip({ ownerSub: 'someone-else' })
    expect([matches(filters({ ownership: 'mine' })), matches(filters({ ownership: 'shared' }))]).toEqual([true, false])
    expect([matches(filters({ ownership: 'mine' }), shared), matches(filters({ ownership: 'shared' }), shared)]).toEqual([false, true])
  })

  it('keeps trips whose dates overlap the range, inclusive at both ends', () => {
    expect(matches(filters({ dateFrom: '2026-08-14' }))).toBe(true)
    expect(matches(filters({ dateFrom: '2026-08-15' }))).toBe(false)
    expect(matches(filters({ dateTo: '2026-08-10' }))).toBe(true)
    expect(matches(filters({ dateTo: '2026-08-09' }))).toBe(false)
    expect(matches(filters({ dateFrom: '2026-08-11', dateTo: '2026-08-12' }))).toBe(true)
  })

  it('applies distance and gain bounds inclusively', () => {
    expect(matches(filters({}, { minMiles: '18', maxMiles: '18' }))).toBe(true)
    expect(matches(filters({}, { minMiles: '18.1' }))).toBe(false)
    expect(matches(filters({}, { maxElev: '4499' }))).toBe(false)
    expect(matches(filters({}, { minElev: '4500' }))).toBe(true)
  })

  it('reads bounds in metric units when the user is on metric', () => {
    // 18 mi ≈ 29 km; 4,500 ft ≈ 1,372 m.
    expect(matches(filters({ sys: 'metric' }, { minMiles: '28', maxMiles: '30' }))).toBe(true)
    expect(matches(filters({ sys: 'metric' }, { maxMiles: '25' }))).toBe(false)
    expect(matches(filters({ sys: 'metric' }, { minElev: '1400' }))).toBe(false)
  })

  it("doesn't filter out trips with no distance or gain recorded", () => {
    const bare = makeTrip({ distanceMiles: undefined, elevationGainFt: undefined })
    expect(matches(filters({}, { minMiles: '5', minElev: '1000' }), bare)).toBe(true)
  })

  it('filters by status, treating a missing status as complete', () => {
    expect(matches(filters({ statusFilter: ['planning', 'ready'] }))).toBe(true)
    expect(matches(filters({ statusFilter: ['complete'] }))).toBe(false)
    expect(matches(filters({ statusFilter: ['complete'] }), makeTrip({ status: undefined }))).toBe(true)
  })
})

describe('filter state', () => {
  it('reports active filters, ignoring search', () => {
    expect(hasActiveFilters(filters({ search: 'x' }))).toBe(false)
    expect(hasActiveFilters(filters({ ownership: 'shared' }))).toBe(true)
    expect(hasActiveFilters(filters({}, { maxElev: '3000' }))).toBe(true)
    expect(hasActiveFilters(filters({ statusFilter: ['ready'] }))).toBe(true)
  })

  it('drops a distance/gain range entered under the other unit system', () => {
    const stored = { sys: 'metric' as const, minMiles: '10', maxMiles: '', minElev: '', maxElev: '' }
    expect(resolveDistElevFilters(stored, 'metric').minMiles).toBe('10')
    expect(resolveDistElevFilters(stored, 'imperial').minMiles).toBe('')
  })

  it('toggles a status in and out of the list', () => {
    expect(toggleStatusValue(['ready'], 'planning')).toEqual(['ready', 'planning'])
    expect(toggleStatusValue(['ready', 'planning'], 'ready')).toEqual(['planning'])
  })

  it('shows a result count only for a settled, filtered list', () => {
    expect(shouldShowResultCount('ench', false, false, false)).toBe(true)
    expect(shouldShowResultCount('  ', true, false, false)).toBe(true)
    expect(shouldShowResultCount('', false, false, false)).toBe(false)
    expect(shouldShowResultCount('ench', false, true, false)).toBe(false)
    expect(shouldShowResultCount('ench', false, false, true)).toBe(false)
  })
})
