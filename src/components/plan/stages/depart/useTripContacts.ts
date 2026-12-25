import { useMemo } from 'react'
import { useMyContacts, useSaveMyContacts } from '../../../../hooks/useMyContacts'
import { useMyDepart, useSaveMyDepart } from '../../../../hooks/useMyDepart'
import { MAX_CONTACTS } from '../../../../lib/contacts'
import { hiddenContacts, shownContacts } from '../../../contacts/contacts.helpers'
import { tripContactActions } from './tripContactActions'

/**
 * One trip's emergency contacts: the caller's usual ones (always current, from
 * their account) minus any left off this trip, plus this trip's own.
 */
export function useTripContacts(tripId: string | undefined) {
  const usualQuery = useMyContacts()
  const departQuery = useMyDepart(tripId)
  const usualSave = useSaveMyContacts()
  const departSave = useSaveMyDepart(tripId)

  const sources = useMemo(() => ({
    usual: usualQuery.data ?? [],
    tripContacts: departQuery.data?.tripContacts ?? [],
    hiddenContactIds: departQuery.data?.hiddenContactIds ?? [],
  }), [usualQuery.data, departQuery.data])

  return {
    shown: shownContacts(sources),
    hidden: hiddenContacts(sources),
    hasUsual: sources.usual.length > 0,
    canAdd: sources.usual.length < MAX_CONTACTS && sources.tripContacts.length < MAX_CONTACTS,
    loading: usualQuery.isPending || departQuery.isPending,
    failed: usualSave.failed || departSave.failed,
    actions: tripContactActions({ usual: usualSave.latest, saveUsual: usualSave.save, trip: departSave.latest, saveTrip: departSave.save }),
  }
}
