import { useState } from 'react'
import type { GearItem, GearItemInput } from '../../lib/gear'
import { useDeleteGearItem, useUpdateGearItem } from '../../hooks/useGear'
import { useSaveError } from './useSaveError'

const DELETE_FAILED = 'Deleting failed — try again.'

/** Save and delete for GearItemDialog; each closes the dialog when it succeeds. */
export function useGearItemActions(item: GearItem, onClose: () => void) {
  const update = useUpdateGearItem()
  const remove = useDeleteGearItem()
  const { error, run } = useSaveError()
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  async function save(input: GearItemInput) {
    if (await run(async () => { await update.mutateAsync({ id: item._id, input }) })) onClose()
  }

  async function confirmDelete() {
    const deleted = await run(() => remove.mutateAsync(item._id), DELETE_FAILED)
    if (deleted) onClose()
    else setConfirmingDelete(false)
  }

  return {
    error, save, confirmDelete, confirmingDelete, setConfirmingDelete,
    busy: update.isPending || remove.isPending, saving: update.isPending, deleting: remove.isPending,
  }
}
