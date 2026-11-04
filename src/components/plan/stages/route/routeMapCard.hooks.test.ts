import type { ChangeEvent } from 'react'
import { QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/api'
import { MAX_GPX_FILE_BYTES } from '../../../../lib/gpx'
import { makeTrip } from '../../../../test/factories'
import { useGpxImport } from './routeMapCard.hooks'

vi.mock('../../../../lib/api', () => ({ api: { put: vi.fn() } }))

describe('useGpxImport', () => {
  it('shows an error and saves nothing when the file is over the size limit', async () => {
    const file = new File(['<gpx/>'], 'huge.gpx')
    Object.defineProperty(file, 'size', { value: MAX_GPX_FILE_BYTES + 1 })
    const { result } = renderHook(() => useGpxImport(makeTrip(), new QueryClient(), true))

    await act(() => result.current.handleGpxUpload({ target: { files: [file] } } as unknown as ChangeEvent<HTMLInputElement>))

    expect(result.current.uploadError).toBe('GPX file is too large (the limit is 50 MB)')
    expect(result.current.uploadLabel).toBeNull()
    expect(api.put).not.toHaveBeenCalled()
  })
})
