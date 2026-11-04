import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../lib/api'
import { MAX_GPX_FILE_BYTES } from '../../lib/gpx'
import { makeTrip } from '../../test/factories'
import { importGpxFile } from './gpxMapSection.actions'

vi.mock('../../lib/api', () => ({ api: { put: vi.fn() } }))

describe('importGpxFile', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('shows an error and saves nothing when the file is over the size limit', async () => {
    const file = new File(['<gpx/>'], 'huge.gpx')
    Object.defineProperty(file, 'size', { value: MAX_GPX_FILE_BYTES + 1 })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const setError = vi.fn()
    const setImporting = vi.fn()

    await importGpxFile(file, { type: 'track-new' }, {
      trip: makeTrip(), gpxTracks: [], onTripUpdated: vi.fn(), setImporting, setError,
    })

    expect(setError).toHaveBeenLastCalledWith('GPX file is too large (the limit is 50 MB)')
    expect(api.put).not.toHaveBeenCalled()
    expect(setImporting).toHaveBeenLastCalledWith(null)
  })
})
