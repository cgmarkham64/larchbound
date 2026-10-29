import type { Trip } from '../../types'
import { useDeleteTrip } from '../../hooks/useTrips'
import { ConfirmDialog } from './ConfirmDialog'
import { useConfirmAction } from './useConfirmAction'

const DELETE_FAILED = "Couldn't delete the trip. Try again."

interface Props {
  trip: Trip
  onClose: () => void
  onDeleted: () => void
}

export function DeleteConfirm({ trip, onClose, onDeleted }: Props) {
  const { mutateAsync, isPending } = useDeleteTrip()
  const { error, confirm } = useConfirmAction(() => mutateAsync(trip._id), onDeleted, DELETE_FAILED)

  return (
    <ConfirmDialog
      title="Delete trip?"
      body={
        <>
          <p className="text-body text-text-mid mb-[6px]">
            <span className="text-text">{trip.title}</span> will be permanently deleted.
          </p>
          <p className="text-body-sm text-text-dim">This action cannot be undone.</p>
        </>
      }
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      isPending={isPending}
      error={error}
      onConfirm={confirm}
      onClose={onClose}
    />
  )
}