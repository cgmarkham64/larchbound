import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { EMPTY_MY_DEPART, fetchMyDepart, saveMyDepart, type MyDepart } from '../lib/planDepart'

const myDepartKey = (tripId: string) => ['myDepart', tripId]

// Each save sends whole lists, so saves run one at a time, in order.
const SAVE_SCOPE = { id: 'my-depart-saves' }

// Only the caller writes their own record, and every edit goes into the cache
// before it's saved, so a background refetch could only land an older copy.
export function useMyDepart(tripId: string | undefined) {
  return useQuery({
    queryKey: myDepartKey(tripId ?? ''),
    queryFn: () => fetchMyDepart(tripId!),
    enabled: !!tripId,
    staleTime: Infinity,
  })
}

/** Saves part of the caller's record; the cache shows it at once. A failed save reloads what the server has. */
export function useSaveMyDepart(tripId: string | undefined) {
  const qc = useQueryClient()
  const { mutate, isError } = useMutation({
    mutationFn: (patch: Partial<MyDepart>) => saveMyDepart(tripId!, patch),
    scope: SAVE_SCOPE,
    onError: () => qc.invalidateQueries({ queryKey: myDepartKey(tripId ?? '') }),
  })

  /** The record as of now — so quick edits build on each other, not on the last render. */
  const latest = useCallback(
    (): MyDepart => (tripId && qc.getQueryData<MyDepart | null>(myDepartKey(tripId))) || EMPTY_MY_DEPART,
    [qc, tripId],
  )

  const save = useCallback((patch: Partial<MyDepart>) => {
    if (!tripId) return
    void qc.cancelQueries({ queryKey: myDepartKey(tripId) })
    const next: MyDepart = { ...latest(), ...patch }
    qc.setQueryData(myDepartKey(tripId), next)
    mutate(patch)
  }, [qc, tripId, mutate, latest])

  return { save, latest, failed: isError }
}
