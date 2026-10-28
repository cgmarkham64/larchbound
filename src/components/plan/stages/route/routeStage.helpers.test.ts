import { describe, expect, it } from 'vitest'
import {
  addMinutesToTime, applyReconnectResults, buildActiveDrawStateFromClick, buildGpx, buildMergedRows, closestGpxIdx,
  computeDrawPhaseFlags, computeEditDrawState, computeEditReconnectUpdates, computeEndpointReconnectUpdates,
  computeNewSegmentDrawState, computeShowMap, fetchRoutePreview, fetchSunTimes, fmtMi, formatCoord, formatRouteStats,
  gpxCoordsToMiles, resolveTimePreference, snapToRouteMi, splitSegmentAt, toLatLngs,
} from './routeStage.helpers'
import type { DetectedWaterSource } from '../../../../lib/waterSources'
import type { Waypoint } from '../../../../types'
import type { DrawState, MergedRow, SegRow } from './routeStage.types'

// One degree of latitude is ~69.09 miles with the haversine Earth radius used in lib/geo.
const MI_PER_DEG_LAT = 69.09

type GpxCoord = [number, number, number]

/** A due-north GPX line along lon -120: one point per 0.01° (~0.69 mi), at the given elevations (m). */
function northLine(elevs: number[]): GpxCoord[] {
  return elevs.map((ele, i) => [-120, 47 + i * 0.01, ele])
}

function seg(n: number, path: [number, number][], overrides: Partial<SegRow> = {}): SegRow {
  return { n, name: `Segment ${n}`, mi: 5, gain: 1000, notes: '', path, ...overrides }
}

describe('draw state', () => {
  const phases: [string, DrawState, boolean[]][] = [
    ['idle', { phase: 'idle' }, [false, false, false, false]],
    ['placing-start', { phase: 'placing-start' }, [true, true, false, false]],
    ['placing-end', { phase: 'placing-end', start: [47, -120], snappedToPrev: false }, [true, true, true, false]],
  ]

  it.each(phases)('flags the %s phase', (_label, state, [isDrawing, isPlacingPin, startPlaced, endPlaced]) => {
    expect(computeDrawPhaseFlags(state)).toEqual({ isDrawing, isPlacingPin, startPlaced, endPlaced })
  })

  it('starts a new segment where the last one ended', () => {
    expect(computeNewSegmentDrawState([seg(1, [[47, -120], [47.1, -120]])]))
      .toEqual({ phase: 'placing-end', start: [47.1, -120], snappedToPrev: true })
  })

  it('asks for a start pin on the first segment', () => {
    expect(computeNewSegmentDrawState([])).toEqual({ phase: 'placing-start' })
  })

  it('numbers a newly clicked segment after the last one', () => {
    const state = buildActiveDrawStateFromClick({ phase: 'placing-end', start: [47, -120], snappedToPrev: true }, [seg(1, []), seg(2, [])], 47.1, -120)
    expect(state).toMatchObject({ phase: 'active', start: [47, -120], end: [47.1, -120], segN: 3, name: 'Segment 3', nameAuto: true, loading: true })
  })

  it('keeps the segment number and annotations when redrawing an existing segment', () => {
    const editingSeg = seg(2, [], { notes: 'Steep', water: 'dry', exposure: 'high' })
    const state = buildActiveDrawStateFromClick({ phase: 'placing-end', start: [47, -120], snappedToPrev: false, editingSeg }, [seg(1, []), editingSeg], 47.1, -120)
    expect(state).toMatchObject({ segN: 2, notes: 'Steep', water: 'dry', exposure: 'high' })
  })

  it('opens an existing segment for editing at its endpoints', () => {
    const path: [number, number][] = [[47, -120], [47.05, -120], [47.1, -120]]
    const editingSeg = { ...seg(2, path), path, wakeTime: '05:30' }
    expect(computeEditDrawState(editingSeg)).toMatchObject({
      phase: 'active', start: [47, -120], end: [47.1, -120], segN: 2, nameAuto: false, showMore: false, sunTimesLoading: false,
    })
  })

  it('shows the map once there is something to show', () => {
    expect(computeShowMap(null, false, [])).toBe(false)
    expect(computeShowMap(null, true, [])).toBe(true)
    expect(computeShowMap(null, false, [seg(1, [[47, -120]])])).toBe(true)
  })
})

describe('formatting', () => {
  it('formats distances in either unit system', () => {
    expect(fmtMi(10, 'imperial')).toBe('10.0 mi')
    expect(fmtMi(10, 'metric')).toBe('16.1 km')
  })

  it('summarises the route', () => {
    expect(formatRouteStats(0, 0, 0, 'imperial')).toBe('No segments added yet')
    expect(formatRouteStats(1, 6.5, 4200, 'imperial')).toBe('6.5 mi · +4,200 ft gain · 1 segment')
    expect(formatRouteStats(3, 18, 1000, 'imperial')).toMatch(/3 segments$/)
  })

  it('formats coordinates with hemispheres', () => {
    expect(formatCoord([47.12345, -120.5])).toBe('47.123°N, 120.500°W')
    expect(formatCoord([-33.9, 18.4])).toBe('33.900°S, 18.400°E')
  })
})

describe('segment reconnection', () => {
  const segments = [
    seg(1, [[47.0, -120], [47.1, -120]]),
    seg(2, [[47.1, -120], [47.2, -120]]),
    seg(3, [[47.2, -120], [47.3, -120]]),
  ]

  it("moving a segment's end also moves the next segment's start", () => {
    expect(computeEndpointReconnectUpdates(segments, 1, 'end', [47.25, -120])).toEqual([
      { si: 1, start: [47.1, -120], end: [47.25, -120] },
      { si: 2, start: [47.25, -120], end: [47.3, -120] },
    ])
  })

  it("moving a segment's start also moves the previous segment's end", () => {
    expect(computeEndpointReconnectUpdates(segments, 1, 'start', [47.05, -120])).toEqual([
      { si: 1, start: [47.05, -120], end: [47.2, -120] },
      { si: 0, start: [47.0, -120], end: [47.05, -120] },
    ])
  })

  it('has no neighbour to move at either end of the route', () => {
    expect(computeEndpointReconnectUpdates(segments, 2, 'end', [47.4, -120])).toHaveLength(1)
    expect(computeEndpointReconnectUpdates(segments, 0, 'start', [46.9, -120])).toHaveLength(1)
  })

  it('only reconnects the neighbours whose shared endpoint changed in an edit', () => {
    expect(computeEditReconnectUpdates(segments, segments[1], [47.1, -120], [47.25, -120])).toEqual([
      { si: 2, start: [47.25, -120], end: [47.3, -120] },
    ])
    expect(computeEditReconnectUpdates(segments, segments[1], [47.1, -120], [47.2, -120])).toEqual([])
  })

  it('applies new routes to reconnected segments, skipping failed lookups', () => {
    const next = applyReconnectResults(segments, [
      { si: 0, preview: { path: [[47, -120], [47.12, -120]], mi: 8.2912, gain: 1500, sparkElevs: [] } },
      { si: 1, preview: null },
    ])
    expect(next[0]).toMatchObject({ mi: 8.3, gain: 1500, path: [[47, -120], [47.12, -120]] })
    expect(next[1]).toBe(segments[1])
  })
})

describe('GPX geometry', () => {
  it('flips [lon, lat, ele] to [lat, lon]', () => {
    expect(toLatLngs([[-120, 47, 100]])).toEqual([[47, -120]])
    expect(toLatLngs(undefined)).toEqual([])
  })

  it('measures a track in miles', () => {
    expect(gpxCoordsToMiles(northLine([0, 0, 0, 0, 0]))).toBeCloseTo(0.04 * MI_PER_DEG_LAT, 1)
  })

  it('finds the track point nearest a pin', () => {
    expect(closestGpxIdx(northLine([0, 0, 0, 0]), [47.021, -120])).toBe(2)
  })

  it('measures distance along the route to the nearest point', () => {
    expect(snapToRouteMi(47.02, -119.999, northLine([0, 0, 0, 0]))).toBeCloseTo(0.02 * MI_PER_DEG_LAT, 1)
    expect(snapToRouteMi(46, -120, northLine([0, 0]))).toBe(0)
  })

  it('writes a GPX track, omitting missing elevations', () => {
    const gpx = buildGpx([[-120, 47, 1500], [-120, 47.01, 0]], 'Snow Lakes')
    expect(gpx).toContain('<name>Snow Lakes</name>')
    expect(gpx).toContain('<trkpt lat="47" lon="-120"><ele>1500</ele></trkpt>')
    expect(gpx).toContain('<trkpt lat="47.01" lon="-120"></trkpt>')
  })
})

// Regression: track labels are user-named, and an unescaped "&" made the export invalid XML.
it('escapes XML special characters in the GPX track name', () => {
  expect(buildGpx([[-120, 47, 0]], `Colchuck & Aasgard <"loop'>`))
    .toContain('<name>Colchuck &amp; Aasgard &lt;&quot;loop&apos;&gt;</name>')
})

describe('fetchRoutePreview from a GPX track', () => {
  // Elevations climb 100 m, dip 50 m, climb 150 m: 250 m (≈820 ft) of gain.
  const track = northLine([1000, 1100, 1050, 1200, 1200])

  it('slices the track between the two pins and counts only the climbs', async () => {
    const preview = await fetchRoutePreview([47.0, -120], [47.03, -120], track)
    expect(preview.path).toEqual([[47, -120], [47.01, -120], [47.02, -120], [47.03, -120]])
    expect(preview.mi).toBeCloseTo(0.03 * MI_PER_DEG_LAT, 1)
    expect(preview.gain).toBe(820)
    expect(preview.sparkElevs).toEqual([1000, 1100, 1050, 1200])
  })

  // Regression: drawing against the file's direction (e.g. the return leg of an
  // out-and-back) returned the slice in file order, so the path started at the end
  // pin and the descent was counted as gain.
  it('follows the direction the segment was drawn, not the file', async () => {
    const preview = await fetchRoutePreview([47.03, -120], [47.0, -120], track)
    expect(preview.path).toEqual([[47.03, -120], [47.02, -120], [47.01, -120], [47, -120]])
    expect(preview.sparkElevs).toEqual([1200, 1050, 1100, 1000])
    // Only the 50 m climb from 1050 → 1100 is uphill this way round.
    expect(preview.gain).toBe(160)
  })
})

describe('splitSegmentAt', () => {
  const original = seg(1, [[47.0, -120], [47.1, -120], [47.2, -120]], {
    name: 'Snow Lakes', gain: 3000, notes: 'Bring spikes', water: 'reliable', exposure: 'med', hard: true, wakeTime: '05:00',
  })

  it('splits the path at the point and shares the gain by distance', () => {
    const halves = splitSegmentAt(original, 0, [47.05, -120])
    expect(halves?.segA).toMatchObject({ name: 'Snow Lakes', path: [[47, -120], [47.05, -120]], gain: 750, notes: 'Bring spikes', hard: true, wakeTime: '05:00' })
    expect(halves?.segB).toMatchObject({ name: 'Snow Lakes (cont.)', path: [[47.05, -120], [47.1, -120], [47.2, -120]], gain: 2250, notes: '', hard: undefined, wakeTime: undefined })
    expect(halves?.segB.water).toBe('reliable')
    expect((halves?.segA.mi ?? 0) + (halves?.segB.mi ?? 0)).toBeCloseTo(0.2 * MI_PER_DEG_LAT, 0)
  })

  it('refuses an edge outside the path', () => {
    expect(splitSegmentAt(original, 2, [47.25, -120])).toBeNull()
    expect(splitSegmentAt(original, -1, [47, -120])).toBeNull()
    expect(splitSegmentAt({ ...original, path: undefined }, 0, [47, -120])).toBeNull()
  })
})

describe('times', () => {
  it.each([
    ['06:00', 30, '06:30'], ['23:45', 30, '00:15'], ['00:10', -20, '23:50'], ['12:00', 0, '12:00'],
  ])('%s + %d min → %s', (time, minutes, expected) => {
    expect(addMinutesToTime(time, minutes)).toBe(expected)
  })

  it('resolves a time preference from sunrise, sunset or a fixed time', () => {
    expect(resolveTimePreference({ mode: 'relative', anchor: 'sunrise', offsetMinutes: -45 }, '05:30', '20:30')).toBe('04:45')
    expect(resolveTimePreference({ mode: 'relative', anchor: 'sunset', offsetMinutes: -60 }, '05:30', '20:30')).toBe('19:30')
    expect(resolveTimePreference({ mode: 'static', staticTime: '06:15' }, '05:30', '20:30')).toBe('06:15')
    expect(resolveTimePreference({ mode: 'static' }, '05:30', '20:30')).toBe('05:30')
  })

  // Regression: these were longitude-based "solar" times with no daylight saving.
  it("gives sunrise and sunset as clock time at the trip's location", () => {
    expect(fetchSunTimes(47.6062, -122.3321, '2026-06-21')).toEqual({ sunrise: expect.stringMatching(/^05:1\d$/), sunset: expect.stringMatching(/^21:1\d$/) })
    expect(fetchSunTimes(40.07912, -105.69292, '2026-07-15')?.sunrise).toMatch(/^05:[45]\d$/)
  })

  it('computes sunrise before sunset, and nothing in polar night', () => {
    const times = fetchSunTimes(47.5, -120.7, '2026-07-01')
    expect(times?.sunrise).toMatch(/^\d{2}:\d{2}$/)
    expect((times?.sunrise ?? '') < (times?.sunset ?? '')).toBe(true)
    expect(fetchSunTimes(80, 0, '2026-12-21')).toBeNull()
  })
})

describe('buildMergedRows', () => {
  const route = northLine([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]) // ~6.9 mi due north
  const segments = [seg(1, [[47, -120], [47.05, -120]], { mi: 3 }), seg(2, [[47.05, -120], [47.1, -120]], { mi: 4 })]

  function water(id: string, distFromStartMi: number, waypointType: DetectedWaterSource['waypointType'] = 'lots-of-water'): DetectedWaterSource {
    return {
      id, label: id, lat: 47, lon: -120, osmClass: 'spring', intermittent: false, waypointType,
      distFromStartMi, snapDistM: 10, passIndex: 1, passCount: 1,
    }
  }

  const kinds = (rows: MergedRow[]) => rows.map((r) => r.kind === 'water' ? `water:${r.entry.id}` : r.kind === 'camp' ? `camp:${r.seg.n}` : r.kind)

  it('is empty with no segments and no water', () => {
    expect(buildMergedRows([], [], undefined, undefined)).toEqual([])
  })

  it('interleaves trailhead, camps and water by distance', () => {
    const rows = buildMergedRows(segments, [water('creek', 5), water('spring', 1)], undefined, route)
    expect(kinds(rows)).toEqual(['start', 'water:spring', 'camp:1', 'water:creek', 'camp:2'])
  })

  it('gives the trailhead distances to the first camp and first real water', () => {
    const [start] = buildMergedRows(segments, [water('dry wash', 0.5, 'no-water'), water('spring', 2)], undefined, route)
    expect(start).toEqual({ kind: 'start', toNextCampMi: 3, toNextWaterMi: 2, lat: 47, lon: -120 })
  })

  it('flags a leg with no water between camps, but never the finish', () => {
    const rows = buildMergedRows(segments, [water('dry wash', 5, 'no-water')], undefined, route)
    const camps = rows.filter((r) => r.kind === 'camp')
    expect(camps.map((c) => c.kind === 'camp' && [c.distFromStartMi, c.toNextCampMi, c.dryLeg, c.isFinish])).toEqual([
      [3, 4, true, false],
      [7, null, false, true],
    ])
  })

  it('places marked waypoints along the route, water ones as water rows', () => {
    const waypoints: Waypoint[] = [
      { id: 'w1', type: 'campsite', label: 'Lake camp', lat: 47.03, lon: -120 },
      { id: 'w2', type: 'some-water', label: 'Seep', lat: 47.08, lon: -120 },
    ]
    const rows = buildMergedRows(segments, [], waypoints, route)
    expect(kinds(rows)).toEqual(['start', 'waypoint', 'camp:1', 'water:w2', 'camp:2'])
  })

  it('ignores waypoints when there is no route line to place them on', () => {
    const waypoints: Waypoint[] = [{ id: 'w1', type: 'campsite', label: 'Lake camp', lat: 47.03, lon: -120 }]
    expect(kinds(buildMergedRows(segments, [], waypoints, undefined))).toEqual(['start', 'camp:1', 'camp:2'])
  })
})
