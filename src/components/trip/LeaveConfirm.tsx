import type { Trip } from '../../types'
import { useLeaveTrip } from '../../hooks/useTrips'
import { ConfirmDialog } from './ConfirmDialog'
import { useConfirmAction } from './useConfirmAction'

const LEAVE_FAILED = "Couldn't leave the trip. Try again."

interface Props {
  trip: Trip
  onClose: () => void
  onLeft: () => void
}

export function LeaveConfirm({ trip, onClose, onLeft }: Props) {
  const { mutateAsync, isPending } = useLeaveTrip()
  const { error, confirm } = useConfirmAction(() => mutateAsync(trip._id), onLeft, LEAVE_FAILED)

  return (
    <ConfirmDialog
      title="Leave trip?"
      body={
        <>
          <p className="text-body text-text-mid mb-[6px]">
            You'll lose access to <span className="text-text">{trip.title}</span>.
          </p>
          <p className="text-body-sm text-text-dim">
            The trip won't be deleted. The owner can invite you again if needed.
          </p>
        </>
      }
      confirmLabel="Leave trip"
      pendingLabel="Leaving…"
      isPending={isPending}
      error={error}
      onConfirm={confirm}
      onClose={onClose}
    />
  )
}