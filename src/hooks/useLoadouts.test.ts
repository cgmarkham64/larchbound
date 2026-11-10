import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, waitFor } from '@testing-library/react'
import { renderHookWithProviders } from '../test/renderWithProviders'
import * as loadoutsApi from '../lib/loadouts'
import type { Loadout } from '../lib/loadouts'
import { useLoadouts } from './useLoadouts'
import { useLoadoutEdits } from '../components/gear/loadouts/useLoadoutEdits'

vi.mock('../lib/loadouts')

const summer: Loadout = {
  _id: 'l1', name: 'Summer', description: null, isDefault: true, createdAt: '',
  items: [{ gearItemId: 'bottle', qty: 1, use: 'carried' }],
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (err: unknown) => void
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
  return { promise, resolve, reject }
}

function renderEditor() {
  return renderHookWithProviders(() => {
    const { data } = useLoadouts()
    const loadout = data?.[0] ?? summer
    return { loadout, edits: useLoadoutEdits(loadout) }
  })
}

const sentQtys = () => vi.mocked(loadoutsApi.updateLoadout).mock.calls.map(([, input]) => input.items?.[0]?.qty)

beforeEach(() => {
  vi.resetAllMocks()
})

describe('loadout edits', () => {
  // Regression: each click built its list from the last render, so two quick clicks both sent qty 2.
  it('builds each quick click on the one before it', async () => {
    vi.mocked(loadoutsApi.fetchLoadouts).mockResolvedValue([summer])
    vi.mocked(loadoutsApi.updateLoadout).mockImplementation(async (_id, input) => ({ ...summer, ...input, description: null }))
    const { result } = renderEditor()
    await waitFor(() => expect(result.current.loadout).toEqual(summer))

    act(() => {
      result.current.edits.changeQty('bottle', 1)
      result.current.edits.changeQty('bottle', 1)
    })

    await waitFor(() => expect(result.current.loadout.items[0].qty).toBe(3))
    await waitFor(() => expect(sentQtys()).toEqual([2, 3]))
  })

  // Regression: a failed save reloaded straight away, while a save queued behind it was still to come.
  it('after a failed save, reloads once the saves queued behind it are done', async () => {
    const stored = { ...summer, items: [{ gearItemId: 'bottle', qty: 3, use: 'carried' as const }] }
    vi.mocked(loadoutsApi.fetchLoadouts).mockResolvedValueOnce([summer]).mockResolvedValue([stored])
    const first = deferred<Loadout>()
    const second = deferred<Loadout>()
    vi.mocked(loadoutsApi.updateLoadout).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { result } = renderEditor()
    await waitFor(() => expect(result.current.loadout).toEqual(summer))

    act(() => {
      result.current.edits.changeQty('bottle', 1)
      result.current.edits.changeQty('bottle', 1)
    })
    await act(async () => first.reject(new Error('offline')))
    expect(loadoutsApi.fetchLoadouts).toHaveBeenCalledTimes(1)

    await act(async () => second.resolve(stored))
    await waitFor(() => expect(loadoutsApi.fetchLoadouts).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.loadout).toEqual(stored))
  })
})
