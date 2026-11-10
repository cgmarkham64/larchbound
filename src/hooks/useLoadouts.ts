import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createLoadout, deleteLoadout, fetchLoadouts, updateLoadout, type Loadout, type LoadoutInput } from '../lib/loadouts'
import { useAuthStore } from '../store/auth'

const loadoutsKey = (sub: string | undefined) => ['loadouts', sub]

// One scope: loadout saves run one at a time, in order, so a slow older save
// can't land after a newer one and undo it (every save sends the whole item list).
const SAVE_SCOPE = { id: 'loadout-saves' }

export function useLoadouts() {
  const sub = useAuthStore((s) => s.user?.id)
  return useQuery({ queryKey: loadoutsKey(sub), queryFn: fetchLoadouts, enabled: !!sub })
}

/** The edit as the cache should show it: making one default un-defaults the rest. */
function applyEdit(loadouts: Loadout[], id: string, input: LoadoutInput): Loadout[] {
  return loadouts.map((l) => {
    if (l._id === id) return { ...l, ...input, description: input.description === undefined ? l.description : input.description }
    return input.isDefault ? { ...l, isDefault: false } : l
  })
}

export function useCreateLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationFn: createLoadout,
    scope: SAVE_SCOPE,
    // A new loadout can take the default from another, so reload the list rather than guess.
    onSuccess: () => qc.invalidateQueries({ queryKey: loadoutsKey(sub) }),
  })
}

/** Shows the edit at once; if the save fails, reloads what the server has. */
export function useUpdateLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: LoadoutInput }) => updateLoadout(id, input),
    scope: SAVE_SCOPE,
    onMutate: async ({ id, input }) => {
      await qc.cancelQueries({ queryKey: loadoutsKey(sub) })
      qc.setQueryData<Loadout[]>(loadoutsKey(sub), (loadouts) => (loadouts ? applyEdit(loadouts, id, input) : loadouts))
    },
    onError: () => qc.invalidateQueries({ queryKey: loadoutsKey(sub) }),
  })
}

export function useDeleteLoadout() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationFn: deleteLoadout,
    scope: SAVE_SCOPE,
    onSuccess: (_void, id) => qc.setQueryData<Loadout[]>(loadoutsKey(sub), (loadouts) => loadouts?.filter((l) => l._id !== id)),
  })
}
