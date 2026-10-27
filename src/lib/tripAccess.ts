import type { Trip } from '../types'
import { isOwnedBy } from './utils'

const EDIT_ROLE = 'edit'

export interface AccessInfo {
  isOwner: boolean
  canEdit: boolean
}

export function deriveAccess(trip: Pick<Trip, 'ownerSub' | 'sharedWith'>, userId: string | undefined): AccessInfo {
  const isOwner = isOwnedBy(trip.ownerSub, userId)
  const collaborator = !isOwner && userId
    ? trip.sharedWith?.find((c) => c.sub === userId)
    : undefined
  const canEdit = isOwner || collaborator?.role === EDIT_ROLE
  return { isOwner, canEdit }
}
