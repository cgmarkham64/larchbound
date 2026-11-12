import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { DEFAULT_WATER_LITERS } from '../components/gear/gear.constants'
import { fetchGearParty, fetchMyGear, markGearReviewed, packLoadout, saveMyGear, saveMyWater, type Pack, type PackedItem } from '../lib/planGear'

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

/**
 * Everyone's pack weights. Fetched when a view that shows them mounts, not after
 * each pack save — the views use the caller's own pack on screen for their row.
 */
export function useGearParty(tripId: string, enabled: boolean) {
  return useQuery({ queryKey: gearPartyKey(tripId), queryFn: () => fetchGearParty(tripId), enabled })
}

/** Reads the pack from the cache at the moment it's called, so quick edits build on each other. */
export function useLatestPack(tripId: string) {
  const qc = useQueryClient()
  return useCallback(() => qc.getQueryData<Pack | null>(myGearKey(tripId)) ?? null, [qc, tripId])
}

// Trips with a failed save in the current run. Saves queued behind a failure
// were built on top of it, so each of those packs is reloaded once every
// queued save has settled — whichever trip's save happens to settle last.
const reloadWhenSettled = new Set<string>()

function afterLastSave(qc: QueryClient) {
  // This save still counts as mutating while it settles.
  if (qc.isMutating({ mutationKey: SAVE_KEY }) > 1) return
  for (const tripId of reloadWhenSettled) void qc.invalidateQueries({ queryKey: myGearKey(tripId) })
  reloadWhenSettled.clear()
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
    onError: () => { reloadWhenSettled.add(tripId) },
    onSettled: () => afterLastSave(qc),
  })

  const save = useCallback((items: PackedItem[]) => {
    void qc.cancelQueries({ queryKey: myGearKey(tripId) })
    // Changing the pack counts as reviewing it, as the server records too.
    qc.setQueryData<Pack | null>(myGearKey(tripId), (pack) => ({ ...pack, items, waterLiters: pack?.waterLiters ?? DEFAULT_WATER_LITERS, reviewed: true }))
    mutate(items)
  }, [qc, tripId, mutate])

  return { save, failed: isError }
}

/**
 * Sets the most water the caller carries. Shown at once, and queued with the
 * pack saves, so a loadout swap's reply can't land an older amount over it.
 */
export function useSaveWater(tripId: string) {
  const qc = useQueryClient()
  const { mutate } = useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: (liters: number) => saveMyWater(tripId, liters),
    scope: SAVE_SCOPE,
    onError: () => { reloadWhenSettled.add(tripId) },
    onSettled: () => afterLastSave(qc),
  })
  return useCallback((liters: number) => {
    void qc.cancelQueries({ queryKey: myGearKey(tripId) })
    qc.setQueryData<Pack | null>(myGearKey(tripId), (pack) => (pack ? { ...pack, waterLiters: liters, reviewed: true } : pack))
    mutate(liters)
  }, [qc, tripId, mutate])
}

/**
 * Opening the Gear stage counts as reviewing a pack that was copied in
 * automatically. Shown at once. A failed save isn't retried or reloaded (a
 * reload would bring back `reviewed: false` and ask again in a loop, and could
 * land over pack edits still saving); the next visit just asks again.
 */
export function useMarkGearReviewed(tripId: string) {
  const qc = useQueryClient()
  const { mutate } = useMutation({ mutationFn: () => markGearReviewed(tripId) })
  return useCallback(() => {
    qc.setQueryData<Pack | null>(myGearKey(tripId), (pack) => (pack ? { ...pack, reviewed: true } : pack))
    mutate()
  }, [qc, tripId, mutate])
}

/** Replaces the pack with a fresh copy of one of the caller's loadouts. */
export function usePackLoadout(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: (loadoutId: string) => packLoadout(tripId, loadoutId),
    scope: SAVE_SCOPE,
    onSuccess: (pack) => qc.setQueryData(myGearKey(tripId), pack),
    onSettled: () => afterLastSave(qc),
  })
}
