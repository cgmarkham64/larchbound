import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, waitFor } from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { spyOnInvalidations } from '../test/queryClientSpies'
import { renderHookWithProviders } from '../test/renderWithProviders'
import { makeTrip } from '../test/factories'
import * as plansApi from '../lib/plans'
import { usePlan, useCreatePlan, useDeletePlan, useUpdatePlan } from './usePlans'

vi.mock('../lib/plans')

// usePlan retries up to twice, so a failing fetch makes three calls in all.
const MAX_FETCHES = 3

function httpError(status: number) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError(`HTTP ${status}`, undefined, config, undefined, {
    status, statusText: '', headers: {}, config, data: {},
  })
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('usePlan', () => {
  it('does not fetch without an id', () => {
    const { result } = renderHookWithProviders(() => usePlan(undefined))
    expect(result.current.fetchStatus).toBe('idle')
    expect(plansApi.fetchPlan).not.toHaveBeenCalled()
  })

  it('fails straight away on a 4xx — a missing or forbidden plan won’t change on retry', async () => {
    vi.mocked(plansApi.fetchPlan).mockRejectedValue(httpError(404))
    const { result } = renderHookWithProviders(() => usePlan('t1'))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(plansApi.fetchPlan).toHaveBeenCalledTimes(1)
  })

  it.each([500, 429, undefined])('retries a transient failure (status %s) twice', async (status) => {
    vi.mocked(plansApi.fetchPlan).mockRejectedValue(status ? httpError(status) : new Error('Network Error'))
    const { result } = renderHookWithProviders(() => usePlan('t1'))
    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(plansApi.fetchPlan).toHaveBeenCalledTimes(MAX_FETCHES)
  })

  it('recovers when a retry succeeds', async () => {
    const trip = makeTrip()
    vi.mocked(plansApi.fetchPlan).mockRejectedValueOnce(httpError(503)).mockResolvedValue(trip)
    const { result } = renderHookWithProviders(() => usePlan(trip._id))
    await waitFor(() => expect(result.current.data).toEqual(trip))
  })
})

describe('plan mutations', () => {
  it('useCreatePlan refreshes every trips query', async () => {
    vi.mocked(plansApi.createPlan).mockResolvedValue(makeTrip())
    const { result, queryClient } = renderHookWithProviders(() => useCreatePlan())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync())
    expect(keys()).toEqual([['trips']])
  })

  it('useUpdatePlan refreshes the saved plan and the trip list', async () => {
    const trip = makeTrip()
    vi.mocked(plansApi.updatePlan).mockResolvedValue(trip)
    const { result, queryClient } = renderHookWithProviders(() => useUpdatePlan())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync({ id: trip._id, body: { title: 'Renamed' } }))
    expect(plansApi.updatePlan).toHaveBeenCalledWith(trip._id, { title: 'Renamed' })
    expect(keys()).toEqual([['plan', trip._id], ['trips']])
  })

  // Regression: it refreshed a ['plans'] key nothing read, so a cancelled setup's trip stayed listed.
  it('useDeletePlan refreshes every trips query', async () => {
    vi.mocked(plansApi.deletePlan).mockResolvedValue()
    const { result, queryClient } = renderHookWithProviders(() => useDeletePlan())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync('t1'))
    expect(keys()).toEqual([['trips']])
  })

  it('useUpdatePlan leaves the cache alone when the save fails', async () => {
    vi.mocked(plansApi.updatePlan).mockRejectedValue(new Error('offline'))
    const { result, queryClient } = renderHookWithProviders(() => useUpdatePlan())
    const keys = spyOnInvalidations(queryClient)
    await act(() => expect(result.current.mutateAsync({ id: 't1', body: {} })).rejects.toThrow('offline'))
    expect(keys()).toEqual([])
  })
})
