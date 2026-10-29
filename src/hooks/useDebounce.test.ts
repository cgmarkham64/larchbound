import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useDebounce } from './useDebounce'

const DELAY_MS = 300

function renderDebounce(initial: string, delay = DELAY_MS) {
  return renderHook(({ value, delay }) => useDebounce(value, delay), { initialProps: { value: initial, delay } })
}

describe('useDebounce', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('returns the initial value straight away', () => {
    const { result } = renderDebounce('a')
    expect(result.current).toBe('a')
  })

  it('holds a new value until the delay has passed', () => {
    const { result, rerender } = renderDebounce('a')
    rerender({ value: 'b', delay: DELAY_MS })
    act(() => { vi.advanceTimersByTime(DELAY_MS - 1) })
    expect(result.current).toBe('a')
    act(() => { vi.advanceTimersByTime(1) })
    expect(result.current).toBe('b')
  })

  it('restarts the delay on every change, so only the last value lands', () => {
    const { result, rerender } = renderDebounce('a')
    rerender({ value: 'ab', delay: DELAY_MS })
    act(() => { vi.advanceTimersByTime(DELAY_MS - 1) })
    rerender({ value: 'abc', delay: DELAY_MS })
    act(() => { vi.advanceTimersByTime(DELAY_MS - 1) })
    expect(result.current).toBe('a')
    act(() => { vi.advanceTimersByTime(1) })
    expect(result.current).toBe('abc')
  })

  it('cancels the pending update on unmount', () => {
    const { rerender, unmount } = renderDebounce('a')
    rerender({ value: 'b', delay: DELAY_MS })
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
