import { useState } from 'react'
import type { Pack } from '../../../../lib/planGear'
import { useLoadouts } from '../../../../hooks/useLoadouts'
import { SwitchLoadoutDialog } from './SwitchLoadoutDialog'

/** Under the pack's heading: where it came from, and a way to start over from another loadout. */
export function PackSourceLine({ tripId, pack }: { tripId: string; pack: Pack }) {
  const { data: loadouts = [] } = useLoadouts()
  const [switching, setSwitching] = useState(false)

  return (
    <div className="flex items-center gap-1.5 flex-wrap text-fine text-text-mid">
      {pack.sourceLoadoutName
        ? <span>Started from <span className="text-text">{pack.sourceLoadoutName}</span></span>
        : <span>Packed from your closet</span>}
      {loadouts.length > 0 && (
        <>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => setSwitching(true)} className="btn-text text-amber hover:text-amber-hover">Switch loadout</button>
        </>
      )}
      {switching && <SwitchLoadoutDialog tripId={tripId} loadouts={loadouts} onClose={() => setSwitching(false)} />}
    </div>
  )
}
