import { afterEach, describe, expect, it, vi } from 'vitest'
import { enrichWithElevation, parseGpx } from './gpx'
import colchuckGpx from '../test/fixtures/colchuck.gpx?raw'

// Pins current parsing behaviour ahead of the GPX-hardening work in TODO.md → Beta.

function gpx(points: string): string {
  return `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">${points}</gpx>`
}

describe('parseGpx', () => {
  it('reads track points as [lon, lat, ele] with the first timestamp', () => {
    const { track, firstTimestamp } = parseGpx(colchuckGpx)
    expect(track.type).toBe('LineString')
    expect(track.coordinates).toHaveLength(4)
    expect(track.coordinates[0]).toEqual([-120.8209, 47.5275, 1035])
    expect(track.coordinates[3]).toEqual([-120.8196, 47.5033, 1680])
    expect(firstTimestamp).toBe('2026-08-10T15:02:11Z')
  })

  it('reads route points from planned-route files', () => {
    const { track } = parseGpx(gpx('<rte><rtept lat="47.1" lon="-120.1"/><rtept lat="47.2" lon="-120.2"/></rte>'))
    expect(track.coordinates).toEqual([[-120.1, 47.1, 0], [-120.2, 47.2, 0]])
  })

  it('treats a missing elevation as 0 and a missing time as no timestamp', () => {
    const { track, firstTimestamp } = parseGpx(gpx('<trk><trkseg><trkpt lat="47" lon="-120"/></trkseg></trk>'))
    expect(track.coordinates).toEqual([[-120, 47, 0]])
    expect(firstTimestamp).toBeUndefined()
  })

  it('rejects malformed XML', () => {
    expect(() => parseGpx('<gpx><trk>')).toThrow('Invalid GPX file')
  })

  it('rejects a file with no points', () => {
    expect(() => parseGpx(gpx('<trk><name>Empty</name></trk>'))).toThrow('No track points found in GPX file')
  })
})

describe('enrichWithElevation', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function stubElevationApi(elevations: (number | null)[], ok = true) {
    const fetchMock = vi.fn().mockResolvedValue({ ok, json: async () => ({ elevation: elevations }) })
    vi.stubGlobal('fetch', fetchMock)
    return fetchMock
  }

  it('leaves a track that already has elevations alone', async () => {
    const fetchMock = stubElevationApi([])
    const coords: [number, number, number][] = [[-120, 47, 0], [-120, 47.01, 1200]]
    expect(await enrichWithElevation(coords)).toBe(coords)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('looks up every point of a short flat track', async () => {
    const fetchMock = stubElevationApi([1000, null])
    const result = await enrichWithElevation([[-120, 47, 0], [-120.1, 47.1, 0]])
    expect(result).toEqual([[-120, 47, 1000], [-120.1, 47.1, 0]])
    expect(fetchMock.mock.calls[0][0]).toContain('latitude=47,47.1&longitude=-120,-120.1')
  })

  it('samples 100 points of a long track and interpolates the rest', async () => {
    const coords: [number, number, number][] = Array.from({ length: 199 }, (_, i) => [-120, 47 + i * 0.001, 0])
    // Sampled indices are 0, 2, 4 … 198; give each the elevation 10 × its index.
    stubElevationApi(Array.from({ length: 100 }, (_, i) => i * 20))
    const result = await enrichWithElevation(coords)
    expect(result[0][2]).toBe(0)
    expect(result[1][2]).toBe(10)
    expect(result[197][2]).toBe(1970)
    expect(result[198][2]).toBe(1980)
    expect(coords[1][2]).toBe(0)
  })

  it('throws when the lookup fails', async () => {
    stubElevationApi([], false)
    await expect(enrichWithElevation([[-120, 47, 0]])).rejects.toThrow('Elevation lookup failed')
  })

  it('returns an empty track unchanged', async () => {
    expect(await enrichWithElevation([])).toEqual([])
  })
})
