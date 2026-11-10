import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, waitFor } from '@testing-library/react'
import { renderHookWithProviders } from '../test/renderWithProviders'
import * as gearApi from '../lib/gear'
import type { GearItem } from '../lib/gear'
import { useCreateGearItem, useDeleteGearItem, useGearItems } from './useGear'

vi.mock('../lib/gear')

function gearItem(id: string, name: string): GearItem {
  return {
    _id: id, productId: null, variantId: null, overrides: { name, category: 'other' }, color: null, notes: null,
    purchaseDate: null, defaultUse: 'carried', retired: false, createdAt: '', product: null,
    resolved: { name, brand: null, category: 'other', weightGrams: 100, catalogWeightGrams: null, modified: false },
  }
}

const tent = gearItem('i1', 'Tent')
const quilt = gearItem('i2', 'Quilt')

function renderCloset() {
  return renderHookWithProviders(() => {
    const { data, isError } = useGearItems()
    return { closet: { data, isError }, create: useCreateGearItem(), remove: useDeleteGearItem() }
  })
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('closet cache', () => {
  it('adds and removes saved items without a refetch', async () => {
    vi.mocked(gearApi.fetchGearItems).mockResolvedValue([tent])
    vi.mocked(gearApi.createGearItem).mockResolvedValue(quilt)
    vi.mocked(gearApi.deleteGearItem).mockResolvedValue()
    const { result } = renderCloset()
    await waitFor(() => expect(result.current.closet.data).toEqual([tent]))

    await act(() => result.current.create.mutateAsync({}))
    await waitFor(() => expect(result.current.closet.data).toEqual([tent, quilt]))
    await act(() => result.current.remove.mutateAsync('i1'))
    await waitFor(() => expect(result.current.closet.data).toEqual([quilt]))
    expect(gearApi.fetchGearItems).toHaveBeenCalledTimes(1)
  })

  // Regression: an add with no closet loaded wrote a one-item closet over the real one.
  it('refetches instead of showing a one-item closet when the closet never loaded', async () => {
    vi.mocked(gearApi.fetchGearItems).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([tent, quilt])
    vi.mocked(gearApi.createGearItem).mockResolvedValue(quilt)
    const { result } = renderCloset()
    await waitFor(() => expect(result.current.closet.isError).toBe(true))

    await act(() => result.current.create.mutateAsync({}))
    await waitFor(() => expect(result.current.closet.data).toEqual([tent, quilt]))
    expect(gearApi.fetchGearItems).toHaveBeenCalledTimes(2)
  })
})
