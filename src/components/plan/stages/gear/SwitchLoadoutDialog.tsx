import { useState } from 'react'
import type { Loadout } from '../../../../lib/loadouts'
import { usePackLoadout } from '../../../../hooks/useMyGear'
import { extractApiError } from '../../../../lib/utils'
import { ConfirmDialog } from '../../../trip/ConfirmDialog'
import { LoadoutSelect } from './LoadoutSelect'

const SWITCH_FAILED = "Couldn't switch loadouts. Try again."

interface Props {
  tripId: string
  loadouts: Loadout[]
  onClose: () => void
}

/** Starts a packed trip's pack over from another loadout. */
export function SwitchLoadoutDialog({ tripId, loadouts, onClose }: Props) {
  const packLoadout = usePackLoadout(tripId)
  const [choice, setChoice] = useState('')

  return (
    <ConfirmDialog
      title="Switch loadout"
      body={(
        <div className="flex flex-col gap-3">
          <p className="text-body-sm text-text-mid">This replaces your pack for this trip, including anything you added or left home. Your saved loadouts don't change.</p>
          <LoadoutSelect loadouts={loadouts} value={choice} onChange={setChoice} placeholder="Pick a loadout…" />
        </div>
      )}
      confirmLabel="Replace my pack"
      pendingLabel="Replacing…"
      confirmDisabled={!choice}
      isPending={packLoadout.isPending}
      error={packLoadout.isError ? (extractApiError(packLoadout.error) ?? SWITCH_FAILED) : undefined}
      onConfirm={() => packLoadout.mutate(choice, { onSuccess: onClose })}
      onClose={onClose}
    />
  )
}
