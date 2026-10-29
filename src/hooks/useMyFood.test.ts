import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, waitFor } from '@testing-library/react'
import { focusManager } from '@tanstack/react-query'
import { renderHookWithProviders } from '../test/renderWithProviders'
import * as planFoodApi from '../lib/planFood'
import type { MyFoodData } from '../components/plan/types'
import { useCacheMyFood, useMyFood, useSaveMyFood } from './useMyFood'

vi.mock('../lib/planFood')

const TRIP_ID = 't1'

function myFood(calories: string): MyFoodData {
  return { meals: [], mealsLocked: false, resupplyStops: [], targets: { calories, protein: '', fat: '', carbs: '' } }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((r) => { resolve = r })
  return { promise, resolve }
}

// Reads the query's fields during render, as a component would — the query only
// re-renders for fields that were read.
function renderFoodHooks(tripId: string | undefined) {
  return renderHookWithProviders(() => {
    const { data, isSuccess, fetchStatus } = useMyFood(tripId)
    return { query: { data, isSuccess, fetchStatus }, cache: useCacheMyFood() }
  })
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('useMyFood', () => {
  it('does not fetch without a trip id', () => {
    const { result } = renderFoodHooks(undefined)
    expect(result.current.query.fetchStatus).toBe('idle')
    expect(planFoodApi.fetchMyFood).not.toHaveBeenCalled()
  })

  it('loads the caller’s food for the trip', async () => {
    vi.mocked(planFoodApi.fetchMyFood).mockResolvedValue(myFood('2500'))
    const { result } = renderFoodHooks(TRIP_ID)
    await waitFor(() => expect(result.current.query.data).toEqual(myFood('2500')))
    expect(planFoodApi.fetchMyFood).toHaveBeenCalledWith(TRIP_ID)
  })

  it('does not refetch on window focus, which could land a pre-edit copy', async () => {
    vi.mocked(planFoodApi.fetchMyFood).mockResolvedValue(myFood('2500'))
    const { result } = renderFoodHooks(TRIP_ID)
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true))
    act(() => { focusManager.setFocused(false); focusManager.setFocused(true) })
    expect(planFoodApi.fetchMyFood).toHaveBeenCalledTimes(1)
    focusManager.setFocused(undefined)
  })

  it('a cached edit shows without waiting on a save or refetch', async () => {
    vi.mocked(planFoodApi.fetchMyFood).mockResolvedValue(myFood('2500'))
    const { result } = renderFoodHooks(TRIP_ID)
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true))
    act(() => result.current.cache(TRIP_ID, myFood('3000')))
    await waitFor(() => expect(result.current.query.data).toEqual(myFood('3000')))
    expect(planFoodApi.fetchMyFood).toHaveBeenCalledTimes(1)
  })

  it('a refetch already in flight does not overwrite a newer cached edit', async () => {
    vi.mocked(planFoodApi.fetchMyFood).mockResolvedValueOnce(myFood('2500'))
    const { result, queryClient } = renderFoodHooks(TRIP_ID)
    await waitFor(() => expect(result.current.query.isSuccess).toBe(true))

    const stale = deferred<MyFoodData>()
    vi.mocked(planFoodApi.fetchMyFood).mockReturnValueOnce(stale.promise)
    act(() => { void queryClient.refetchQueries({ queryKey: ['myFood', TRIP_ID] }) })
    act(() => result.current.cache(TRIP_ID, myFood('3000')))
    await act(async () => { stale.resolve(myFood('2500')) })
    await waitFor(() => expect(result.current.query.fetchStatus).toBe('idle'))

    expect(result.current.query.data).toEqual(myFood('3000'))
  })
})

describe('useSaveMyFood', () => {
  it('saves the food without touching the cache, so a slow response can’t undo a newer edit', async () => {
    vi.mocked(planFoodApi.saveMyFood).mockResolvedValue()
    const { result, queryClient } = renderHookWithProviders(() => useSaveMyFood())
    queryClient.setQueryData(['myFood', TRIP_ID], myFood('3000'))
    await act(() => result.current.mutateAsync({ tripId: TRIP_ID, food: myFood('2500') }))
    expect(planFoodApi.saveMyFood).toHaveBeenCalledWith(TRIP_ID, myFood('2500'))
    expect(queryClient.getQueryData(['myFood', TRIP_ID])).toEqual(myFood('3000'))
  })
})
