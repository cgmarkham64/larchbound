import { DEG_TO_RAD, haversineMeters } from './geo'

type Coord = [number, number, number]

export const HORIZONTAL_TOLERANCE_M = 5
export const ELEVATION_TOLERANCE_M = 5
/** Segment endpoints, mile markers and water sources all snap to stored points, so gaps stay short. */
export const MAX_POINT_SPACING_M = 100

const METERS_PER_DEGREE = haversineMeters(0, 0, 1, 0)

/**
 * How far a point strays from the chord between two others, as a multiple of
 * the tolerances: above 1 means dropping it would visibly change the track.
 * Measures to the chord's nearest point rather than its infinite line, so the
 * turnaround of an out-and-back (whose ends nearly touch) still counts.
 */
function deviationFromChord([lon, lat, ele]: Coord, start: Coord, end: Coord): number {
  const lonScale = METERS_PER_DEGREE * Math.cos(start[1] * DEG_TO_RAD)
  const px = (lon - start[0]) * lonScale
  const py = (lat - start[1]) * METERS_PER_DEGREE
  const cx = (end[0] - start[0]) * lonScale
  const cy = (end[1] - start[1]) * METERS_PER_DEGREE
  const chordSq = cx * cx + cy * cy
  const t = chordSq === 0 ? 0 : Math.min(1, Math.max(0, (px * cx + py * cy) / chordSq))
  const horizontalM = Math.hypot(px - t * cx, py - t * cy)
  const elevationM = Math.abs(ele - (start[2] + t * (end[2] - start[2])))
  return Math.max(horizontalM / HORIZONTAL_TOLERANCE_M, elevationM / ELEVATION_TOLERANCE_M)
}

function mostDeviantBetween(coords: Coord[], first: number, last: number): { index: number; deviation: number } {
  let index = first
  let deviation = 0
  for (let i = first + 1; i < last; i++) {
    const d = deviationFromChord(coords[i], coords[first], coords[last])
    if (d > deviation) { deviation = d; index = i }
  }
  return { index, deviation }
}

// Douglas–Peucker, with an explicit stack because a long recording can nest too deep to recurse.
function markShapePoints(coords: Coord[], keep: Uint8Array): void {
  const spans: [number, number][] = [[0, coords.length - 1]]
  while (spans.length > 0) {
    const [first, last] = spans.pop()!
    const { index, deviation } = mostDeviantBetween(coords, first, last)
    if (deviation > 1) {
      keep[index] = 1
      spans.push([first, index], [index, last])
    }
  }
}

function markSpacingPoints(coords: Coord[], keep: Uint8Array): void {
  let sinceKeptM = 0
  for (let i = 1; i < coords.length; i++) {
    const [lon1, lat1] = coords[i - 1]
    const [lon2, lat2] = coords[i]
    sinceKeptM += haversineMeters(lat1, lon1, lat2, lon2)
    if (sinceKeptM >= MAX_POINT_SPACING_M) keep[i] = 1
    if (keep[i]) sinceKeptM = 0
  }
}

/**
 * Thins a dense recording (a 1 Hz watch track is tens of thousands of points)
 * while preserving its shape and elevation profile. Tracks whose points are
 * already further apart than MAX_POINT_SPACING_M come back with every point.
 */
export function simplifyTrack(coords: Coord[]): Coord[] {
  if (coords.length <= 2) return coords
  const keep = new Uint8Array(coords.length)
  keep[0] = 1
  keep[coords.length - 1] = 1
  markShapePoints(coords, keep)
  markSpacingPoints(coords, keep)
  return coords.filter((_, i) => keep[i])
}
