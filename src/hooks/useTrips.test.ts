import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, waitFor } from '@testing-library/react'
import { spyOnInvalidations } from '../test/queryClientSpies'
import { renderHookWithProviders, TEST_USER } from '../test/renderWithProviders'
import { makeTrip } from '../test/factories'
import * as tripsApi from '../lib/trips'
import {
  useTrips, useCreateTrip, useUpdateTrip, useDeleteTrip, useUnshareTrip, useLeaveTrip,
} from './useTrips'

vi.mock('../lib/trips')

const TRIPS_KEY = ['trips', TEST_USER.id]
const INPUT: tripsApi.TripInput = {
  title: 'Enchantments', location: 'Leavenworth, WA', startDate: '2026-08-10', endDate: '2026-08-14',
}

function runner<Vars>(mutation: { mutateAsync: (vars: Vars) => Promise<unknown> }, vars: Vars) {
  return () => mutation.mutateAsync(vars)
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('useTrips', () => {
  it('fetches the signed-in user’s trips under a per-user key', async () => {
    const trip = makeTrip()
    vi.mocked(tripsApi.fetchTrips).mockResolvedValue([trip])
    const { result, queryClient } = renderHookWithProviders(() => useTrips())
    await waitFor(() => expect(result.current.data).toEqual([trip]))
    expect(queryClient.getQueryData(TRIPS_KEY)).toEqual([trip])
  })

  it('does not fetch while signed out', () => {
    const { result } = renderHookWithProviders(() => useTrips(), { user: null })
    expect(result.current.fetchStatus).toBe('idle')
    expect(tripsApi.fetchTrips).not.toHaveBeenCalled()
  })
})

describe('trip mutations', () => {
  // Each case's useRun hook returns a function that runs its mutation with valid variables.
  const cases = [
    {
      name: 'useCreateTrip',
      mock: tripsApi.createTrip,
      succeed: () => vi.mocked(tripsApi.createTrip).mockResolvedValue(makeTrip()),
      useRun: () => runner(useCreateTrip(), INPUT),
    },
    {
      name: 'useUpdateTrip',
      mock: tripsApi.updateTrip,
      succeed: () => vi.mocked(tripsApi.updateTrip).mockResolvedValue(makeTrip()),
      useRun: () => runner(useUpdateTrip(), { id: 't1', input: INPUT }),
    },
    {
      name: 'useDeleteTrip',
      mock: tripsApi.deleteTrip,
      succeed: () => vi.mocked(tripsApi.deleteTrip).mockResolvedValue(),
      useRun: () => runner(useDeleteTrip(), 't1'),
    },
    {
      name: 'useLeaveTrip',
      mock: tripsApi.leaveTrip,
      succeed: () => vi.mocked(tripsApi.leaveTrip).mockResolvedValue(),
      useRun: () => runner(useLeaveTrip(), 't1'),
    },
  ]

  it.each(cases)('$name refreshes the user’s trip list on success', async ({ succeed, useRun }) => {
    succeed()
    const { result, queryClient } = renderHookWithProviders(useRun)
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current())
    expect(keys()).toEqual([TRIPS_KEY])
  })

  it.each(cases)('$name leaves the cache alone when the request fails', async ({ mock, useRun }) => {
    vi.mocked(mock).mockRejectedValue(new Error('offline'))
    const { result, queryClient } = renderHookWithProviders(useRun)
    const keys = spyOnInvalidations(queryClient)
    await act(() => expect(result.current()).rejects.toThrow('offline'))
    expect(keys()).toEqual([])
  })

  it('useUnshareTrip refreshes the trip list and that trip’s plan', async () => {
    vi.mocked(tripsApi.unshareTrip).mockResolvedValue()
    const { result, queryClient } = renderHookWithProviders(() => useUnshareTrip())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync({ tripId: 't1', collaboratorSub: 'editor-sub' }))
    expect(tripsApi.unshareTrip).toHaveBeenCalledWith('t1', 'editor-sub')
    expect(keys()).toEqual([TRIPS_KEY, ['plan', 't1']])
  })
})
