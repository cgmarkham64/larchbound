import { isAxiosError } from 'axios'
import type { GpxTrack } from '../types'
import { simplifyTrack } from './simplifyTrack'
import { extractApiError, httpStatusOf } from './utils'

export interface ParsedGpx {
  track: GpxTrack
  /** ISO 8601 timestamp of the first track point — present when the GPX includes <time> elements */
  firstTimestamp?: string
}

interface LinePoint {
  coordinate: [number, number, number]
  time?: string
}

const HTTP_PAYLOAD_TOO_LARGE = 413
const BYTES_PER_MB = 1_000_000
const MAX_GPX_FILE_MB = 50
export const MAX_GPX_FILE_BYTES = MAX_GPX_FILE_MB * BYTES_PER_MB
const ELEVATION_BATCH = 100
const MAX_LATITUDE = 90
const MAX_LONGITUDE = 180
const MIN_LINE_POINTS = 2

function interpolateElevations(
  result: [number, number, number][],
  indices: number[]
): void {
  for (let si = 0; si < indices.length - 1; si++) {
    const i0 = indices[si]
    const i1 = indices[si + 1]
    const e0 = result[i0][2]
    const e1 = result[i1][2]
    for (let i = i0 + 1; i < i1; i++) {
      const t = (i - i0) / (i1 - i0)
      result[i][2] = e0 + t * (e1 - e0)
    }
  }
}

/**
 * Fills the gaps in a track that only has some of its elevations: 0 means
 * missing, as it does across the app. Gaps between known points are
 * interpolated and gaps at either end copy the nearest known point. A track with
 * no elevations at all comes back as it is, for enrichWithElevation to look up.
 */
function fillElevationGaps(coords: [number, number, number][]): [number, number, number][] {
  const known = coords.flatMap(([, , ele], i) => (ele !== 0 ? [i] : []))
  if (known.length === 0 || known.length === coords.length) return coords

  const result: [number, number, number][] = coords.map((c) => [c[0], c[1], c[2]])
  interpolateElevations(result, known)
  const firstKnown = known[0]
  const lastKnown = known[known.length - 1]
  for (let i = 0; i < firstKnown; i++) result[i][2] = result[firstKnown][2]
  for (let i = lastKnown + 1; i < result.length; i++) result[i][2] = result[lastKnown][2]
  return result
}

/**
 * Fills in missing elevation data (all-zero ele values) by querying the
 * Open-Meteo elevation API. Samples up to ELEVATION_BATCH evenly-spaced
 * points and linearly interpolates elevations for the rest.
 * Throws if the network request fails — callers should handle gracefully.
 */
export async function enrichWithElevation(
  coords: [number, number, number][]
): Promise<[number, number, number][]> {
  if (coords.length === 0) return coords
  if (coords.some(([,, ele]) => ele !== 0)) return coords

  const indices =
    coords.length <= ELEVATION_BATCH
      ? Array.from({ length: coords.length }, (_, i) => i)
      : Array.from({ length: ELEVATION_BATCH }, (_, i) =>
          Math.round((i * (coords.length - 1)) / (ELEVATION_BATCH - 1))
        )

  const lats = indices.map((i) => coords[i][1]).join(',')
  const lons = indices.map((i) => coords[i][0]).join(',')

  const res = await fetch(
    `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`
  )
  if (!res.ok) throw new Error('Elevation lookup failed')
  const data: { elevation: (number | null)[] } = await res.json()

  const result: [number, number, number][] = coords.map((c) => [c[0], c[1], c[2]])
  indices.forEach((origIdx, si) => {
    result[origIdx][2] = data.elevation[si] ?? 0
  })

  if (coords.length > ELEVATION_BATCH) {
    interpolateElevations(result, indices)
  }

  return result
}

function readDegrees(pt: Element, attribute: string, maxAbs: number): number | null {
  const text = pt.getAttribute(attribute)?.trim()
  const degrees = text ? Number(text) : NaN
  return Math.abs(degrees) <= maxAbs ? degrees : null
}

/**
 * A point with a missing, unparseable or out-of-range lat/lon is null, as is
 * exactly 0,0, which some GPS devices write before they get a fix. A bad
 * elevation just reads as missing.
 */
function readPoint(pt: Element): LinePoint | null {
  const lat = readDegrees(pt, 'lat', MAX_LATITUDE)
  const lon = readDegrees(pt, 'lon', MAX_LONGITUDE)
  if (lat === null || lon === null || (lat === 0 && lon === 0)) return null
  const ele = parseFloat(pt.querySelector('ele')?.textContent ?? '')
  const time = pt.querySelector('time')?.textContent?.trim() || undefined
  return { coordinate: [lon, lat, Number.isFinite(ele) ? ele : 0], time }
}

function firstUsableLine(doc: Document, lineTag: string, pointTag: string): LinePoint[] | undefined {
  return Array.from(doc.querySelectorAll(lineTag))
    .map((line) => Array.from(line.querySelectorAll(pointTag)).map(readPoint).filter((pt) => pt !== null))
    .find((points) => points.length >= MIN_LINE_POINTS)
}

/**
 * The one line a GPX file is imported as: its first track with enough valid
 * points (all of that track's segments, in order), else its first such route.
 * Exports from CalTopo and Gaia can hold several of each, which don't join up
 * into a single line.
 */
function selectLine(doc: Document): LinePoint[] | undefined {
  return firstUsableLine(doc, 'trk', 'trkpt') ?? firstUsableLine(doc, 'rte', 'rtept')
}

export function parseGpx(gpxText: string): ParsedGpx {
  const parser = new DOMParser()
  const doc = parser.parseFromString(gpxText, 'application/xml')

  const parseError = doc.querySelector('parsererror')
  if (parseError) throw new Error('Invalid GPX file')

  const points = selectLine(doc)
  if (!points) throw new Error('No valid track found in GPX file')

  // Fill first, so the simplifier doesn't keep missing elevations as real cliffs.
  const coordinates = simplifyTrack(fillElevationGaps(points.map((pt) => pt.coordinate)))
  return { track: { type: 'LineString', coordinates }, firstTimestamp: points[0].time }
}

/** Checks the size before reading, because parsing a huge file blocks the tab. */
export async function readGpxFile(file: File): Promise<ParsedGpx> {
  if (file.size > MAX_GPX_FILE_BYTES) throw new Error(`GPX file is too large (the limit is ${MAX_GPX_FILE_MB} MB)`)
  return parseGpx(await file.text())
}

/**
 * What to tell the user when a GPX import fails. The status check comes first
 * because a 413 can be Express's "request entity too large" or a proxy's HTML
 * page, and axios's own messages ("Request failed with status code 502") mean
 * nothing to a hiker. Errors from reading the file are already written for them.
 */
export function gpxImportErrorMessage(err: unknown): string {
  if (httpStatusOf(err) === HTTP_PAYLOAD_TOO_LARGE) return 'This GPX data is too large to save. Try a shorter file.'
  const apiError = extractApiError(err)
  if (apiError) return apiError
  return err instanceof Error && !isAxiosError(err) ? err.message : 'Failed to import GPX'
}
