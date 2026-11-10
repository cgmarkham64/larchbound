import type { GearItem } from '../../../lib/gear'
import type { Loadout, LoadoutEntry, LoadoutInput } from '../../../lib/loadouts'
import { useLatestLoadout, useSaveLoadout } from '../../../hooks/useLoadouts'
import type { GearUse } from '../../../types'
import { MAX_LOADOUT_QTY } from '../gear.constants'
import { entryFor } from './loadout.helpers'

/**
 * Every change to one loadout. Each saves at once and shows straight away. Item
 * edits start from the latest cached list, not this render's `loadout`, so quick
 * clicks build on each other instead of overwriting each other.
 */
export function useLoadoutEdits(loadout: Loadout) {
  const { save: saveLoadout, failed } = useSaveLoadout()
  const latest = useLatestLoadout()
  const save = (input: LoadoutInput) => saveLoadout(loadout._id, input)
  const editItems = (edit: (items: LoadoutEntry[]) => LoadoutEntry[]) =>
    save({ items: edit((latest(loadout._id) ?? loadout).items) })
  const editEntry = (gearItemId: string, edit: (entry: LoadoutEntry) => LoadoutEntry) =>
    editItems((items) => items.map((entry) => (entry.gearItemId === gearItemId ? edit(entry) : entry)))

  return {
    failed,
    rename: (name: string) => save({ name }),
    describe: (description: string) => save({ description: description.trim() || null }),
    makeDefault: () => save({ isDefault: true }),
    addItem: (item: GearItem) => editItems((items) =>
      (items.some((e) => e.gearItemId === item._id) ? items : [...items, entryFor(item)])),
    removeItem: (gearItemId: string) => editItems((items) => items.filter((entry) => entry.gearItemId !== gearItemId)),
    changeQty: (gearItemId: string, delta: number) =>
      editEntry(gearItemId, (entry) => ({ ...entry, qty: Math.min(MAX_LOADOUT_QTY, Math.max(1, entry.qty + delta)) })),
    setUse: (gearItemId: string, use: GearUse) => editEntry(gearItemId, (entry) => ({ ...entry, use })),
  }
}

export type LoadoutEdits = ReturnType<typeof useLoadoutEdits>
