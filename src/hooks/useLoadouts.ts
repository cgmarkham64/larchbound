import { useCallback } from 'react'
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { createLoadout, deleteLoadout, fetchLoadouts, updateLoadout, type Loadout, type LoadoutInput } from '../lib/loadouts'
import { useAuthStore } from '../store/auth'

const loadoutsKey = (sub: string | undefined) => ['loadouts', sub]

// Loadout saves share one scope, so they run one at a time and in order — every
// save sends the whole item list, and a slow older save mustn't land last.
const SAVE_SCOPE = { id: 'loadout-saves' }
const SAVE_KEY = ['loadout-save']

export function useLoadouts() {
  const sub = useAuthStore((s) => s.user?.id)
  return useQuery({ queryKey: loadoutsKey(sub), queryFn: fetchLoadouts, enabled: !!sub })
}

/**
 * Reads a loadout from the cache at the moment it's called. Edits build on this,
 * not the last render, so two quick clicks each see the other's change.
 */
export function useLatestLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return useCallback(
    (id: string) => qc.getQueryData<Loadout[]>(loadoutsKey(sub))?.find((l) => l._id === id),
    [qc, sub],
  )
}

/** The edit as the cache should show it: making one default un-defaults the rest. */
function applyEdit(loadouts: Loadout[], id: string, input: LoadoutInput): Loadout[] {
  return loadouts.map((l) => {
    if (l._id === id) return { ...l, ...input, description: input.description === undefined ? l.description : input.description }
    return input.isDefault ? { ...l, isDefault: false } : l
  })
}

// Set when a save in the current run fails. Saves queued behind it were built on
// top of the failed change, so the reload waits until they've all settled.
let reloadWhenSettled = false

function reloadAfterLastSave(qc: QueryClient, sub: string | undefined) {
  // This save still counts as mutating while it settles.
  if (!reloadWhenSettled || qc.isMutating({ mutationKey: SAVE_KEY }) > 1) return
  reloadWhenSettled = false
  qc.invalidateQueries({ queryKey: loadoutsKey(sub) })
}

/**
 * Saves an edit to one loadout. The cache shows it at once — written right here,
 * synchronously (onMutate would run a microtask later), so the next click already
 * reads it. If any save fails, the list is reloaded once the queue is done.
 */
export function useSaveLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  const mutation = useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: ({ id, input }: { id: string; input: LoadoutInput }) => updateLoadout(id, input),
    scope: SAVE_SCOPE,
    onError: () => { reloadWhenSettled = true },
    onSettled: () => reloadAfterLastSave(qc, sub),
  })
  const { mutate } = mutation

  const save = useCallback((id: string, input: LoadoutInput) => {
    void qc.cancelQueries({ queryKey: loadoutsKey(sub) })
    qc.setQueryData<Loadout[]>(loadoutsKey(sub), (loadouts) => (loadouts ? applyEdit(loadouts, id, input) : loadouts))
    mutate({ id, input })
  }, [qc, sub, mutate])

  return { save, failed: mutation.isError }
}

export function useCreateLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: createLoadout,
    scope: SAVE_SCOPE,
    // A new loadout can take the default from another, so reload the list rather than guess.
    onSuccess: () => qc.invalidateQueries({ queryKey: loadoutsKey(sub) }),
  })
}

export function useDeleteLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: deleteLoadout,
    scope: SAVE_SCOPE,
    // Deleting the default hands it to another loadout server-side, so reload.
    onSuccess: () => qc.invalidateQueries({ queryKey: loadoutsKey(sub) }),
  })
}
