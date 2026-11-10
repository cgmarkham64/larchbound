import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { fetchGearParty, fetchMyGear, packLoadout, saveMyGear, type Pack, type PackedItem } from '../lib/planGear'

const myGearKey = (tripId: string) => ['myGear', tripId]
const gearPartyKey = (tripId: string) => ['gearParty', tripId]

// Pack saves share one scope, so they run one at a time and in order — every
// save sends the whole list, and a slow older save mustn't land last.
const SAVE_SCOPE = { id: 'pack-saves' }
const SAVE_KEY = ['pack-save']

// Only the caller writes their own pack, and every edit goes into the cache
// before it's saved, so a background refetch could only land an older copy.
export function useMyGear(tripId: string) {
  return useQuery({ queryKey: myGearKey(tripId), queryFn: () => fetchMyGear(tripId), enabled: !!tripId, staleTime: Infinity })
}

/** Everyone's pack weights. Refetched after the caller's own pack saves. */
export function useGearParty(tripId: string, enabled: boolean) {
  return useQuery({ queryKey: gearPartyKey(tripId), queryFn: () => fetchGearParty(tripId), enabled })
}

/** Reads the pack from the cache at the moment it's called, so quick edits build on each other. */
export function useLatestPack(tripId: string) {
  const qc = useQueryClient()
  return useCallback(() => qc.getQueryData<Pack | null>(myGearKey(tripId)) ?? null, [qc, tripId])
}

// Set when a save in the current run fails. Saves queued behind it were built
// on top of the failed change, so the reload waits until they've all settled.
let reloadWhenSettled = false

function afterLastSave(qc: QueryClient, tripId: string) {
  // This save still counts as mutating while it settles.
  if (qc.isMutating({ mutationKey: SAVE_KEY }) > 1) return
  void qc.invalidateQueries({ queryKey: gearPartyKey(tripId) })
  if (!reloadWhenSettled) return
  reloadWhenSettled = false
  void qc.invalidateQueries({ queryKey: myGearKey(tripId) })
}

const toEntry = ({ gearItemId, qty, use, leftHome }: PackedItem) => ({ gearItemId, qty, use, leftHome })

/**
 * Saves the caller's pack as listed. The cache shows it at once — written here,
 * synchronously, so the next click already reads it. If any save fails, the
 * pack is reloaded once the queue is done.
 */
export function useSavePack(tripId: string) {
  const qc = useQueryClient()
  const { mutate, isError } = useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: (items: PackedItem[]) => saveMyGear(tripId, items.map(toEntry)),
    scope: SAVE_SCOPE,
    onError: () => { reloadWhenSettled = true },
    onSettled: () => afterLastSave(qc, tripId),
  })

  const save = useCallback((items: PackedItem[]) => {
    void qc.cancelQueries({ queryKey: myGearKey(tripId) })
    qc.setQueryData<Pack | null>(myGearKey(tripId), (pack) => ({ ...pack, items }))
    mutate(items)
  }, [qc, tripId, mutate])

  return { save, failed: isError }
}

/** Replaces the pack with a fresh copy of one of the caller's loadouts. */
export function usePackLoadout(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: (loadoutId: string) => packLoadout(tripId, loadoutId),
    scope: SAVE_SCOPE,
    onSuccess: (pack) => qc.setQueryData(myGearKey(tripId), pack),
    onSettled: () => afterLastSave(qc, tripId),
  })
}
