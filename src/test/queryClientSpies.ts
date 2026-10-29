import { vi } from 'vitest'
import type { QueryClient } from '@tanstack/react-query'

/** Records every invalidateQueries call; returns a getter for the keys invalidated so far, in order. */
export function spyOnInvalidations(queryClient: QueryClient) {
  const spy = vi.spyOn(queryClient, 'invalidateQueries')
  return () => spy.mock.calls.map(([filters]) => filters?.queryKey)
}
