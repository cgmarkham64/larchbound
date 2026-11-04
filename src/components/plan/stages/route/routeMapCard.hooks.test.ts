import type { ChangeEvent, DragEvent } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/api'
import { MAX_GPX_FILE_BYTES } from '../../../../lib/gpx'
import { makeHttpError, makeTrip } from '../../../../test/factories'
import colchuckGpx from '../../../../test/fixtures/colchuck.gpx?raw'
import { useGpxImport } from './routeMapCard.hooks'

vi.mock('../../../../lib/api', () => ({ api: { put: vi.fn() } }))

const COLCHUCK_POINTS = 4
const SHORT_GPX = '<gpx><trk><trkseg><trkpt lat="47" lon="-120"><ele>1000</ele></trkpt><trkpt lat="48" lon="-121"><ele>1100</ele></trkpt></trkseg></trk></gpx>'

function renderGpxImport() {
  const trip = makeTrip()
  const qc = new QueryClient()
  return renderHook(() => useGpxImport(trip, qc, true))
}

function dropEvent(file: File) {
  return { preventDefault: vi.fn(), dataTransfer: { files: [file] } } as unknown as DragEvent
}

function savedPointCount(call: number): number {
  const body = vi.mocked(api.put).mock.calls[call][1] as { gpxPlanned: { coordinates: unknown[] } }
  return body.gpxPlanned.coordinates.length
}

describe('useGpxImport', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('shows an error and saves nothing when the file is over the size limit', async () => {
    const file = new File(['<gpx/>'], 'huge.gpx')
    Object.defineProperty(file, 'size', { value: MAX_GPX_FILE_BYTES + 1 })
    const { result } = renderGpxImport()

    await act(() => result.current.handleGpxUpload({ target: { files: [file] } } as unknown as ChangeEvent<HTMLInputElement>))

    expect(result.current.uploadError).toBe('GPX file is too large (the limit is 50 MB)')
    expect(result.current.uploadLabel).toBeNull()
    expect(api.put).not.toHaveBeenCalled()
  })

  it('accepts a dropped file whose extension is in capitals', async () => {
    const { result } = renderGpxImport()

    await act(() => result.current.dragHandlers.onDrop(dropEvent(new File([colchuckGpx], 'ROUTE.GPX'))))

    expect(result.current.uploadError).toBeNull()
    expect(savedPointCount(0)).toBe(COLCHUCK_POINTS)
  })

  it('still rejects a dropped file that is not a GPX', async () => {
    const { result } = renderGpxImport()

    await act(() => result.current.dragHandlers.onDrop(dropEvent(new File(['hello'], 'notes.txt'))))

    expect(result.current.uploadError).toBe('Drop a .gpx file to import')
    expect(api.put).not.toHaveBeenCalled()
  })

  it('ignores a file dropped during an import, then accepts one after it finishes', async () => {
    let finishSave = () => {}
    vi.mocked(api.put).mockImplementationOnce(() => new Promise((resolve) => { finishSave = () => resolve({}) }))
    const { result } = renderGpxImport()

    let firstImport = Promise.resolve()
    act(() => { firstImport = result.current.dragHandlers.onDrop(dropEvent(new File([colchuckGpx], 'first.gpx'))) })
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1))

    await act(() => result.current.dragHandlers.onDrop(dropEvent(new File([SHORT_GPX], 'second.gpx'))))
    expect(api.put).toHaveBeenCalledTimes(1)
    expect(savedPointCount(0)).toBe(COLCHUCK_POINTS)

    await act(async () => { finishSave(); await firstImport })
    expect(result.current.uploadLabel).toBeNull()

    await act(() => result.current.dragHandlers.onDrop(dropEvent(new File([SHORT_GPX], 'third.gpx'))))
    expect(api.put).toHaveBeenCalledTimes(2)
    expect(savedPointCount(1)).toBe(2)
  })

  it('explains a save the server rejects as too large', async () => {
    vi.mocked(api.put).mockRejectedValueOnce(makeHttpError(413, { error: 'request entity too large' }))
    const { result } = renderGpxImport()

    await act(() => result.current.dragHandlers.onDrop(dropEvent(new File([colchuckGpx], 'route.gpx'))))

    expect(result.current.uploadError).toBe('This GPX data is too large to save. Try a shorter file.')
  })
})
