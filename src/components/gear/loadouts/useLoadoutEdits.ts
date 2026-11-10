import type { GearItem } from '../../../lib/gear'
import type { Loadout, LoadoutEntry, LoadoutInput } from '../../../lib/loadouts'
import { useUpdateLoadout } from '../../../hooks/useLoadouts'
import type { GearUse } from '../../../types'
import { entryFor } from './loadout.helpers'

const MAX_QTY = 99

/** Every change to one loadout. Each saves at once and shows straight away (useUpdateLoadout). */
export function useLoadoutEdits(loadout: Loadout) {
  const update = useUpdateLoadout()
  const save = (input: LoadoutInput) => update.mutate({ id: loadout._id, input })
  const setItems = (items: LoadoutEntry[]) => save({ items })
  const editEntry = (gearItemId: string, edit: (entry: LoadoutEntry) => LoadoutEntry) =>
    setItems(loadout.items.map((entry) => (entry.gearItemId === gearItemId ? edit(entry) : entry)))

  return {
    failed: update.isError,
    rename: (name: string) => save({ name }),
    describe: (description: string) => save({ description: description.trim() || null }),
    setDefault: (isDefault: boolean) => save({ isDefault }),
    addItem: (item: GearItem) => setItems([...loadout.items, entryFor(item)]),
    removeItem: (gearItemId: string) => setItems(loadout.items.filter((entry) => entry.gearItemId !== gearItemId)),
    setQty: (gearItemId: string, qty: number) =>
      editEntry(gearItemId, (entry) => ({ ...entry, qty: Math.min(MAX_QTY, Math.max(1, qty)) })),
    setUse: (gearItemId: string, use: GearUse) => editEntry(gearItemId, (entry) => ({ ...entry, use })),
  }
}

export type LoadoutEdits = ReturnType<typeof useLoadoutEdits>
