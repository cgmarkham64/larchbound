import type { QueryClient } from '@tanstack/react-query'
import type { useAuthStore } from '../store/auth'

/**
 * Drops every cached query when the signed-in person changes or signs out, so
 * one person's data (contacts, trips, packs) can never show for, or be saved
 * by, the next one in the same tab. Sign-out reloads the page today; this
 * covers any path that doesn't (local /login while signed in, a token that
 * fails to refresh). Returns the unsubscribe.
 */
export function clearCacheOnUserChange(queryClient: QueryClient, store: typeof useAuthStore): () => void {
  return store.subscribe((state, prev) => {
    if (state.user?.id !== prev.user?.id) queryClient.clear()
  })
}
