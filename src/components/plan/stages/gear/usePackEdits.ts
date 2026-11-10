import type { GearItem } from '../../../../lib/gear'
import type { PackedItem } from '../../../../lib/planGear'
import { useLatestPack, useSavePack } from '../../../../hooks/useMyGear'
import type { GearUse } from '../../../../types'
import { MAX_LOADOUT_QTY } from '../../../gear/gear.constants'
import { packedFromCloset } from './gearStage.helpers'

/**
 * Every change to the caller's pack. Each saves at once and shows straight
 * away, built on the latest cached pack so quick clicks don't undo each other.
 * Loadout items are left home rather than removed, so they can be put back;
 * an item added for this trip is just removed.
 */
export function usePackEdits(tripId: string) {
  const { save, failed } = useSavePack(tripId)
  const latest = useLatestPack(tripId)
  const editItems = (edit: (items: PackedItem[]) => PackedItem[]) => save(edit(latest()?.items ?? []))
  const editItem = (gearItemId: string, edit: (item: PackedItem) => PackedItem) =>
    editItems((items) => items.map((item) => (item.gearItemId === gearItemId ? edit(item) : item)))

  return {
    failed,
    add: (item: GearItem) => editItems((items) =>
      (items.some((i) => i.gearItemId === item._id) ? items : [...items, packedFromCloset(item)])),
    remove: (item: PackedItem) => (item.addedForTrip
      ? editItems((items) => items.filter((i) => i.gearItemId !== item.gearItemId))
      : editItem(item.gearItemId, (i) => ({ ...i, leftHome: true }))),
    putBack: (gearItemId: string) => editItem(gearItemId, (i) => ({ ...i, leftHome: false })),
    changeQty: (gearItemId: string, delta: number) =>
      editItem(gearItemId, (i) => ({ ...i, qty: Math.min(MAX_LOADOUT_QTY, Math.max(1, i.qty + delta)) })),
    setUse: (gearItemId: string, use: GearUse) => editItem(gearItemId, (i) => ({ ...i, use })),
  }
}

export type PackEdits = ReturnType<typeof usePackEdits>
