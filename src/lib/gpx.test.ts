import { afterEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'
import { enrichWithElevation, gpxImportErrorMessage, MAX_GPX_FILE_BYTES, parseGpx, readGpxFile } from './gpx'
import { makeHttpError } from '../test/factories'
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

  describe('files with more than one line', () => {
    const ROUTE = '<rte><rtept lat="1" lon="1"/><rtept lat="2" lon="2"/></rte>'
    const SECOND_ROUTE = '<rte><rtept lat="3" lon="3"/><rtept lat="4" lon="4"/></rte>'
    const TRACK = '<trk><trkseg><trkpt lat="10" lon="10"><time>2026-08-10T15:00:00Z</time></trkpt><trkpt lat="11" lon="11"/></trkseg></trk>'
    const SECOND_TRACK = '<trk><trkseg><trkpt lat="20" lon="20"/><trkpt lat="21" lon="21"/></trkseg></trk>'
    const TRACK_COORDS = [[10, 10, 0], [11, 11, 0]]

    it('prefers a track over a route, whichever comes first in the file', () => {
      expect(parseGpx(gpx(ROUTE + TRACK)).track.coordinates).toEqual(TRACK_COORDS)
      expect(parseGpx(gpx(TRACK + ROUTE)).track.coordinates).toEqual(TRACK_COORDS)
    })

    it('takes the first timestamp from the chosen track, not an earlier route', () => {
      expect(parseGpx(gpx(ROUTE + TRACK)).firstTimestamp).toBe('2026-08-10T15:00:00Z')
    })

    it('takes only the first of several tracks', () => {
      expect(parseGpx(gpx(TRACK + SECOND_TRACK)).track.coordinates).toEqual(TRACK_COORDS)
    })

    it('skips a leading track with no points', () => {
      expect(parseGpx(gpx('<trk><name>Empty</name></trk>' + SECOND_TRACK)).track.coordinates).toEqual([[20, 20, 0], [21, 21, 0]])
    })

    it('takes only the first of several routes when there is no track', () => {
      expect(parseGpx(gpx(ROUTE + SECOND_ROUTE)).track.coordinates).toEqual([[1, 1, 0], [2, 2, 0]])
    })

    it('falls back to a route when the only track has no points', () => {
      expect(parseGpx(gpx('<trk><trkseg/></trk>' + ROUTE)).track.coordinates).toEqual([[1, 1, 0], [2, 2, 0]])
    })

    it('keeps every segment of the chosen track, in order', () => {
      const segmented = '<trk><trkseg><trkpt lat="10" lon="10"/></trkseg><trkseg><trkpt lat="11" lon="11"/></trkseg></trk>'
      expect(parseGpx(gpx(segmented + SECOND_TRACK)).track.coordinates).toEqual(TRACK_COORDS)
    })
  })

  it('simplifies a dense recording, keeping its ends and first timestamp', () => {
    const POINTS = 1000
    const METERS_PER_DEGREE = 111_195
    const trkpts = Array.from({ length: POINTS }, (_, i) =>
      `<trkpt lat="${47 + i / METERS_PER_DEGREE}" lon="-120">${i === 0 ? '<time>2026-08-10T15:00:00Z</time>' : ''}</trkpt>`,
    ).join('')
    const { track, firstTimestamp } = parseGpx(gpx(`<trk><trkseg>${trkpts}</trkseg></trk>`))
    expect(track.coordinates.length).toBeLessThan(POINTS / 10)
    expect(track.coordinates[0]).toEqual([-120, 47, 0])
    expect(track.coordinates[track.coordinates.length - 1][1]).toBeCloseTo(47 + (POINTS - 1) / METERS_PER_DEGREE, 6)
    expect(firstTimestamp).toBe('2026-08-10T15:00:00Z')
  })

  it('treats a missing elevation as 0 and a missing time as no timestamp', () => {
    const { track, firstTimestamp } = parseGpx(gpx('<trk><trkseg><trkpt lat="47" lon="-120"/><trkpt lat="48" lon="-120"/></trkseg></trk>'))
    expect(track.coordinates).toEqual([[-120, 47, 0], [-120, 48, 0]])
    expect(firstTimestamp).toBeUndefined()
  })

  describe('elevation gaps', () => {
    function trackWithElevations(...elevations: (number | null)[]): string {
      const trkpts = elevations.map((ele, i) =>
        `<trkpt lat="${47 + i * 0.01}" lon="-120">${ele === null ? '' : `<ele>${ele}</ele>`}</trkpt>`,
      )
      return gpx(`<trk><trkseg>${trkpts.join('')}</trkseg></trk>`)
    }

    function elevationsOf(gpxText: string): number[] {
      return parseGpx(gpxText).track.coordinates.map(([, , ele]) => ele)
    }

    it('interpolates a gap between known elevations', () => {
      expect(elevationsOf(trackWithElevations(1000, null, null, 1300))).toEqual([1000, 1100, 1200, 1300])
    })

    it('fills several separate gaps', () => {
      expect(elevationsOf(trackWithElevations(1000, null, 1200, 1250, null, 1150))).toEqual([1000, 1100, 1200, 1250, 1200, 1150])
    })

    it('copies the nearest known elevation into gaps at either end', () => {
      expect(elevationsOf(trackWithElevations(null, null, 1000, 1100, null))).toEqual([1000, 1000, 1000, 1100, 1100])
    })

    it('treats an unreadable or zero elevation as a gap', () => {
      const trkpts = '<trkpt lat="47" lon="-120"><ele>1000</ele></trkpt>' +
        '<trkpt lat="47.01" lon="-120"><ele>high</ele></trkpt>' +
        '<trkpt lat="47.02" lon="-120"><ele>0</ele></trkpt>' +
        '<trkpt lat="47.03" lon="-120"><ele>1300</ele></trkpt>'
      expect(elevationsOf(gpx(`<trk><trkseg>${trkpts}</trkseg></trk>`))).toEqual([1000, 1100, 1200, 1300])
    })

    it('leaves a track with no elevations at zero, so it can be looked up', () => {
      expect(elevationsOf(trackWithElevations(null, null, null))).toEqual([0, 0, 0])
    })

    it('leaves a track with every elevation alone', () => {
      expect(elevationsOf(trackWithElevations(1000, 1400, 1100))).toEqual([1000, 1400, 1100])
    })

    it('keeps negative elevations as known', () => {
      expect(elevationsOf(trackWithElevations(-80, null, -40))).toEqual([-80, -60, -40])
    })

    it('does not leave cliffs for the simplifier to keep in a dense track', () => {
      const METERS_PER_DEGREE = 111_195
      const trkpts = Array.from({ length: 90 }, (_, i) =>
        `<trkpt lat="${47 + i / METERS_PER_DEGREE}" lon="-120">${i % 10 === 5 ? '' : '<ele>2000</ele>'}</trkpt>`,
      ).join('')
      const elevations = elevationsOf(gpx(`<trk><trkseg>${trkpts}</trkseg></trk>`))
      expect(elevations).toEqual([2000, 2000])
    })
  })

  describe('malformed points', () => {
    const FIRST = '<trkpt lat="47" lon="-120"/>'
    const LAST = '<trkpt lat="48" lon="-121"/>'
    const GOOD_COORDS = [[-120, 47, 0], [-121, 48, 0]]

    function track(...points: string[]): string {
      return gpx(`<trk><trkseg>${points.join('')}</trkseg></trk>`)
    }

    it.each([
      ['a missing lat', '<trkpt lon="-120.5"/>'],
      ['a missing lon', '<trkpt lat="47.5"/>'],
      ['no coordinates at all', '<trkpt/>'],
      ['a blank lat', '<trkpt lat=" " lon="-120.5"/>'],
      ['an unparseable lat', '<trkpt lat="north" lon="-120.5"/>'],
      ['a partly numeric lon', '<trkpt lat="47.5" lon="-120.5W"/>'],
      ['a lat above 90', '<trkpt lat="90.1" lon="-120.5"/>'],
      ['a lat below -90', '<trkpt lat="-90.1" lon="-120.5"/>'],
      ['a lon above 180', '<trkpt lat="47.5" lon="180.1"/>'],
      ['a lon below -180', '<trkpt lat="47.5" lon="-180.1"/>'],
      ['an infinite lon', '<trkpt lat="47.5" lon="Infinity"/>'],
      ['the 0,0 of a device with no GPS fix', '<trkpt lat="0" lon="0"/>'],
    ])('drops a point with %s', (_label, bad) => {
      expect(parseGpx(track(FIRST, bad, LAST)).track.coordinates).toEqual(GOOD_COORDS)
    })

    it('keeps a point on the equator or the prime meridian', () => {
      const coords = parseGpx(track('<trkpt lat="0" lon="-120"/>', '<trkpt lat="47" lon="0"/>')).track.coordinates
      expect(coords).toEqual([[-120, 0, 0], [0, 47, 0]])
    })

    it('keeps points exactly on the coordinate limits', () => {
      const coords = parseGpx(track('<trkpt lat="90" lon="180"/>', '<trkpt lat="-90" lon="-180"/>')).track.coordinates
      expect(coords).toEqual([[180, 90, 0], [-180, -90, 0]])
    })

    it('keeps a point with an unreadable elevation, as if it had none', () => {
      const coords = parseGpx(track('<trkpt lat="47" lon="-120"><ele>high</ele></trkpt>', '<trkpt lat="48" lon="-121"><ele></ele></trkpt>')).track.coordinates
      expect(coords).toEqual(GOOD_COORDS)
    })

    it('takes the first timestamp from the first valid point', () => {
      const badStart = '<trkpt lon="-120"><time>2026-08-10T14:00:00Z</time></trkpt>'
      const goodStart = '<trkpt lat="47" lon="-120"><time>2026-08-10T15:00:00Z</time></trkpt>'
      expect(parseGpx(track(badStart, goodStart, LAST)).firstTimestamp).toBe('2026-08-10T15:00:00Z')
    })

    it('does not let a bad point at the start collapse a dense track', () => {
      const METERS_PER_DEGREE = 111_195
      const dense = Array.from({ length: 300 }, (_, i) => `<trkpt lat="${47 + i / METERS_PER_DEGREE}" lon="-120"/>`)
      expect(parseGpx(track('<trkpt lat="bad" lon="-120"/>', ...dense)).track.coordinates.length).toBeGreaterThan(2)
    })

    it('rejects a line with fewer than 2 valid points', () => {
      expect(() => parseGpx(track(FIRST))).toThrow('No valid track found in GPX file')
      expect(() => parseGpx(track(FIRST, '<trkpt lat="bad" lon="-120"/>'))).toThrow('No valid track found in GPX file')
    })

    it('moves on to the next track when the first has too few valid points', () => {
      const second = `<trk><trkseg>${FIRST}${LAST}</trkseg></trk>`
      expect(parseGpx(gpx(`<trk><trkseg><trkpt lat="bad" lon="0"/></trkseg></trk>${second}`)).track.coordinates).toEqual(GOOD_COORDS)
    })

    it('falls back to a route when no track has enough valid points', () => {
      const route = '<rte><rtept lat="47" lon="-120"/><rtept lat="48" lon="-121"/></rte>'
      expect(parseGpx(gpx(`<trk><trkseg><trkpt lat="bad" lon="0"/></trkseg></trk>${route}`)).track.coordinates).toEqual(GOOD_COORDS)
    })
  })

  it('rejects malformed XML', () => {
    expect(() => parseGpx('<gpx><trk>')).toThrow('Invalid GPX file')
  })

  it('rejects a file with no points', () => {
    expect(() => parseGpx(gpx('<trk><name>Empty</name></trk>'))).toThrow('No valid track found in GPX file')
  })
})

describe('readGpxFile', () => {
  function fileOfSize(size: number): File {
    const file = new File([colchuckGpx], 'route.gpx')
    Object.defineProperty(file, 'size', { value: size })
    return file
  }

  it('reads and parses a file', async () => {
    const { track, firstTimestamp } = await readGpxFile(new File([colchuckGpx], 'route.gpx'))
    expect(track.coordinates).toHaveLength(4)
    expect(firstTimestamp).toBe('2026-08-10T15:02:11Z')
  })

  it('accepts a file exactly at the limit', async () => {
    const { track } = await readGpxFile(fileOfSize(MAX_GPX_FILE_BYTES))
    expect(track.coordinates).toHaveLength(4)
  })

  it('rejects a larger file without reading it', async () => {
    const file = fileOfSize(MAX_GPX_FILE_BYTES + 1)
    const read = vi.spyOn(file, 'text')
    await expect(readGpxFile(file)).rejects.toThrow('GPX file is too large (the limit is 50 MB)')
    expect(read).not.toHaveBeenCalled()
  })
})

describe('gpxImportErrorMessage', () => {
  const TOO_LARGE = 'This GPX data is too large to save. Try a shorter file.'
  const FALLBACK = 'Failed to import GPX'

  it.each([
    ['from Express', { error: 'request entity too large' }],
    ['from a proxy', '<html>413 Request Entity Too Large</html>'],
  ])('explains a 413 %s', (_label, body) => {
    expect(gpxImportErrorMessage(makeHttpError(413, body))).toBe(TOO_LARGE)
  })

  it("passes on the API's own message", () => {
    expect(gpxImportErrorMessage(makeHttpError(400, { error: 'Bad waypoint' }))).toBe('Bad waypoint')
  })

  it('never shows the raw message from axios', () => {
    expect(gpxImportErrorMessage(makeHttpError(502, '<html>Bad gateway</html>'))).toBe(FALLBACK)
    expect(gpxImportErrorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toBe(FALLBACK)
  })

  it('keeps messages from reading the file', () => {
    expect(gpxImportErrorMessage(new Error('Invalid GPX file'))).toBe('Invalid GPX file')
  })

  it('falls back for anything else', () => {
    expect(gpxImportErrorMessage('oops')).toBe(FALLBACK)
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
