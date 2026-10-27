import { useAuthStore } from '../store/auth'
import { deriveAccess, type AccessInfo } from '../lib/tripAccess'
import type { Trip } from '../types'

/** Whether the signed-in user owns the trip and whether they may edit it (owner or `edit`-role collaborator). */
export function useTripAccess(trip: Pick<Trip, 'ownerSub' | 'sharedWith'>): AccessInfo {
  const userId = useAuthStore((s) => s.user?.id)
  return deriveAccess(trip, userId)
}
