import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from '@testing-library/react'
import { renderHookWithProviders } from '../../test/renderWithProviders'
import * as planFoodApi from '../../lib/planFood'
import { makeTrip } from '../../test/factories'
import { useAutosave } from './useAutosave'
import type { MyFoodData, PlanData } from './types'

vi.mock('../../lib/planFood')

const PLAN_ID = 't1'
const DEBOUNCE_MS = 800
const FIRST_RETRY_MS = 2_000

const BEAR_CAN: Partial<PlanData> = { food: { bearCanNeed: 'required' } }

function myFood(calories: string): MyFoodData {
  return { meals: [], mealsLocked: false, resupplyStops: [], targets: { calories, protein: '', fat: '', carbs: '' } }
}

function setup() {
  const doUpdate = vi.fn().mockResolvedValue(makeTrip({ _id: PLAN_ID }))
  const rendered = renderHookWithProviders(() => useAutosave(PLAN_ID, doUpdate))
  return { doUpdate, ...rendered }
}

/** Dispatches a cancelable beforeunload and reports whether the page asked to stay. */
function unloadIsBlocked() {
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.mocked(planFoodApi.saveMyFood).mockResolvedValue()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('useAutosave', () => {
  it('sends changed stages to the plan once the debounce settles', async () => {
    const { result, doUpdate } = setup()
    act(() => result.current.handleChange(BEAR_CAN))
    expect(result.current.saveState).toBe('unsaved')
    await advance(DEBOUNCE_MS)
    expect(doUpdate).toHaveBeenCalledExactlyOnceWith({ id: PLAN_ID, body: { planStages: BEAR_CAN } })
    expect(planFoodApi.saveMyFood).not.toHaveBeenCalled()
    expect(result.current.saveState).toBe('saved')
  })

  it('caches a food edit straight away and saves it to the caller’s own endpoint', async () => {
    const { result, doUpdate, queryClient } = setup()
    act(() => result.current.handleMyFoodChange(myFood('2500')))
    expect(queryClient.getQueryData(['myFood', PLAN_ID])).toEqual(myFood('2500'))
    await advance(DEBOUNCE_MS)
    expect(planFoodApi.saveMyFood).toHaveBeenCalledExactlyOnceWith(PLAN_ID, myFood('2500'))
    expect(doUpdate).not.toHaveBeenCalled()
  })

  it('a failed food save retries only the food', async () => {
    vi.mocked(planFoodApi.saveMyFood).mockRejectedValueOnce(new Error('offline'))
    const { result, doUpdate } = setup()
    act(() => {
      result.current.handleChange(BEAR_CAN)
      result.current.handleMyFoodChange(myFood('2500'))
    })
    await advance(DEBOUNCE_MS)
    expect(result.current.saveState).toBe('unsaved')
    await advance(FIRST_RETRY_MS)
    expect(doUpdate).toHaveBeenCalledTimes(1)
    expect(planFoodApi.saveMyFood).toHaveBeenCalledTimes(2)
    expect(result.current.saveState).toBe('saved')
  })

  it('warns before the tab closes only while edits are unsaved', async () => {
    const { result } = setup()
    expect(unloadIsBlocked()).toBe(false)
    act(() => result.current.handleChange(BEAR_CAN))
    expect(unloadIsBlocked()).toBe(true)
    await advance(DEBOUNCE_MS)
    expect(unloadIsBlocked()).toBe(false)
  })

  it('retries a failed save as soon as the browser is back online', async () => {
    const { result, doUpdate } = setup()
    doUpdate.mockRejectedValueOnce(new Error('offline'))
    act(() => result.current.handleChange(BEAR_CAN))
    await advance(DEBOUNCE_MS)
    expect(doUpdate).toHaveBeenCalledTimes(1)
    await act(async () => { window.dispatchEvent(new Event('online')) })
    expect(doUpdate).toHaveBeenCalledTimes(2)
    expect(result.current.saveState).toBe('saved')
  })

  it('sends waiting edits on unmount, without waiting out the debounce', async () => {
    const { result, doUpdate, unmount } = setup()
    act(() => result.current.handleChange(BEAR_CAN))
    unmount()
    expect(doUpdate).toHaveBeenCalledExactlyOnceWith({ id: PLAN_ID, body: { planStages: BEAR_CAN } })
  })

  it('stops listening for unload and online once unmounted', async () => {
    const { result, doUpdate, unmount } = setup()
    doUpdate.mockRejectedValue(new Error('offline'))
    act(() => result.current.handleChange(BEAR_CAN))
    unmount()
    await act(async () => { window.dispatchEvent(new Event('online')) })
    expect(unloadIsBlocked()).toBe(false)
    expect(doUpdate).toHaveBeenCalledTimes(1)
  })
})
