import { useState } from 'react'
import { useUnshareTrip } from '../../../../hooks/useTrips'
import { isOwnedBy } from '../../../../lib/utils'
import { combinePartners, confirmedPartners, pendingPartners } from './partnersCard.helpers'
import type { PartnersCardTrip } from './partnersCard.types'

export function usePartnersCard(trip: PartnersCardTrip, currentUserSub: string | undefined) {
  const isOwner = isOwnedBy(trip?.ownerSub, currentUserSub)
  const partners = confirmedPartners(trip)
  const pending = pendingPartners(trip)
  const [shareOpen, setShareOpen] = useState(false)
  const unshare = useUnshareTrip()

  function removePartner(sub: string) {
    if (trip?._id) unshare.mutate({ tripId: trip._id, collaboratorSub: sub })
  }

  return {
    isOwner,
    allPartners: combinePartners(partners, pending),
    soloTrip: partners.length <= 1 && pending.length === 0,
    shareOpen, setShareOpen, removePartner,
  }
}
