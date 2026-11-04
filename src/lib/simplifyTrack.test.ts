import { describe, expect, it } from 'vitest'
import { haversineMeters } from './geo'
import { MAX_POINT_SPACING_M, simplifyTrack } from './simplifyTrack'

type Coord = [number, number, number]

const LAT = 47
const LON = -120
const METERS_PER_DEGREE = haversineMeters(0, 0, 1, 0)
const METERS_PER_DEGREE_LON = METERS_PER_DEGREE * Math.cos((LAT * Math.PI) / 180)

/** A point the given metres east and north of a fixed origin. */
function at(eastM: number, northM: number, ele = 0): Coord {
  return [LON + eastM / METERS_PER_DEGREE_LON, LAT + northM / METERS_PER_DEGREE, ele]
}

function northLine(meters: number, ele: (northM: number) => number = () => 0): Coord[] {
  return Array.from({ length: meters + 1 }, (_, m) => at(0, m, ele(m)))
}

function pathMeters(coords: Coord[]): number {
  return coords.slice(1).reduce((sum, [lon, lat], i) => sum + haversineMeters(coords[i][1], coords[i][0], lat, lon), 0)
}

function gainMeters(coords: Coord[]): number {
  return coords.slice(1).reduce((sum, [, , ele], i) => sum + Math.max(0, ele - coords[i][2]), 0)
}

describe('simplifyTrack', () => {
  it('returns a track of one or two points as it is', () => {
    const two = [at(0, 0), at(0, 1)]
    expect(simplifyTrack(two)).toBe(two)
    expect(simplifyTrack([])).toEqual([])
  })

  it('reduces a short straight line to its endpoints', () => {
    const line = northLine(50)
    expect(simplifyTrack(line)).toEqual([line[0], line[50]])
  })

  it('does not change the track it is given', () => {
    const line = northLine(50)
    simplifyTrack(line)
    expect(line).toHaveLength(51)
  })

  it('keeps a corner', () => {
    const corner = at(0, 40)
    const track = [...northLine(40), ...Array.from({ length: 40 }, (_, m) => at(m + 1, 40))]
    expect(simplifyTrack(track)).toEqual([track[0], corner, track[track.length - 1]])
  })

  it('ignores GPS jitter inside the tolerances', () => {
    const track = northLine(30, (m) => (m % 2 ? 2 : 0)).map(([lon, lat, ele], m): Coord => [lon + (m % 2 ? 2 : 0) / METERS_PER_DEGREE_LON, lat, ele])
    expect(simplifyTrack(track)).toHaveLength(2)
  })

  it('keeps a summit on a straight climb, which a lat/lon-only simplifier would lose', () => {
    const SUMMIT_M = 45
    const track = northLine(90, (m) => 1000 + 2 * (SUMMIT_M - Math.abs(m - SUMMIT_M)))
    const kept = simplifyTrack(track)
    expect(Math.max(...kept.map(([, , ele]) => ele))).toBe(1000 + 2 * SUMMIT_M)
    expect(kept.length).toBe(3)
  })

  it('keeps the turnaround of an out-and-back that ends where it started', () => {
    const out = northLine(90)
    const track = [...out, ...out.slice(0, -1).reverse()]
    expect(simplifyTrack(track)).toContain(out[90])
  })

  it('keeps points close enough together to snap to on a long straight stretch', () => {
    const kept = simplifyTrack(northLine(2000))
    const gaps = kept.slice(1).map(([, lat], i) => (lat - kept[i][1]) * METERS_PER_DEGREE)
    expect(Math.max(...gaps)).toBeLessThan(MAX_POINT_SPACING_M + 1)
  })

  it('leaves a sparse planned route untouched, even where it is perfectly straight', () => {
    const route = [at(0, 0), at(0, 500), at(0, 1000), at(0, 1500)]
    expect(simplifyTrack(route)).toEqual(route)
  })

  it('shrinks a dense recording without changing its distance or climb much', () => {
    // A winding, climbing trail sampled about every metre, as a 1 Hz watch does.
    const recording = Array.from({ length: 20_000 }, (_, i) =>
      at(60 * Math.sin(i / 150), i * 0.9, 1000 + 300 * Math.sin(i / 2500)),
    )
    const kept = simplifyTrack(recording)
    expect(kept.length).toBeLessThan(recording.length / 20)
    expect(kept[0]).toEqual(recording[0])
    expect(kept[kept.length - 1]).toEqual(recording[recording.length - 1])
    expect(pathMeters(kept) / pathMeters(recording)).toBeGreaterThan(0.99)
    expect(gainMeters(kept) / gainMeters(recording)).toBeGreaterThan(0.97)
  })
})
