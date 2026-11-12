import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useLoadouts } from '../../../../hooks/useLoadouts'
import { usePackLoadout } from '../../../../hooks/useMyGear'
import { IconPackage } from '../../../icons'
import { LoadoutSelect } from './LoadoutSelect'

const START_FAILED = "Couldn't start from that loadout. Try again."

/**
 * Shown while nothing's packed; once packed, the pack list's header says where it came from.
 * Opening a trip copies in the default loadout, and anyone with a loadout has a default — so
 * having loadouts but no pack only happens on a complete trip, which is never copied into.
 */
export function PackSourceCard({ tripId }: { tripId: string }) {
  const { data: loadouts = [] } = useLoadouts()
  const packLoadout = usePackLoadout(tripId)
  const [choice, setChoice] = useState('')

  return (
    <section aria-label="Loadout" className="bg-surface border border-border rounded-lg px-[18px] py-4 flex gap-3.5 items-center flex-wrap">
      <span className="w-10 h-10 shrink-0 rounded-md bg-amber-dim border border-amber-border text-amber flex items-center justify-center"><IconPackage /></span>
      <div className="flex-[1_1_260px] min-w-0">
        {loadouts.length > 0
          ? (
            <>
              <div className="font-semibold text-body">Nothing packed for this trip</div>
              <p className="text-body-sm text-text-mid">Start from a loadout to record what you carried.</p>
            </>
          )
          : (
            <div className="font-semibold text-body">
              No loadouts yet. <Link to="/gear" className="text-amber hover:text-amber-hover">Build one on the Gear page</Link>, or add from your closet below.
            </div>
          )}
      </div>
      {loadouts.length > 0 && (
        <div className="flex gap-2 items-center flex-wrap">
          <LoadoutSelect loadouts={loadouts} value={choice} onChange={setChoice} placeholder="Pick a loadout…" />
          <button type="button" className="btn btn-sm btn-primary" disabled={!choice || packLoadout.isPending} onClick={() => packLoadout.mutate(choice)}>
            Use it
          </button>
        </div>
      )}
      {packLoadout.isError && <p role="alert" className="basis-full font-mono text-caption text-red">{START_FAILED}</p>}
    </section>
  )
}
