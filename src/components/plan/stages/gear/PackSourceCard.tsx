import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { Pack } from '../../../../lib/planGear'
import { useLoadouts } from '../../../../hooks/useLoadouts'
import { usePackLoadout } from '../../../../hooks/useMyGear'
import { extractApiError } from '../../../../lib/utils'
import { ConfirmDialog } from '../../../trip/ConfirmDialog'
import { IconPackage } from '../../../icons'

const SWITCH_FAILED = "Couldn't switch loadouts. Try again."

/** Which loadout the pack started from, and a way to start over from another. */
export function PackSourceCard({ tripId, pack }: { tripId: string; pack: Pack | null }) {
  const { data: loadouts = [] } = useLoadouts()
  const packLoadout = usePackLoadout(tripId)
  const [choice, setChoice] = useState('')
  const [confirming, setConfirming] = useState(false)
  const chosen = loadouts.find((l) => l._id === choice)

  function start() {
    if (!chosen) return
    packLoadout.mutate(chosen._id, { onSuccess: () => { setConfirming(false); setChoice('') } })
  }

  return (
    <section aria-label="Loadout" className="bg-surface border border-border rounded-lg px-[18px] py-4 flex gap-3.5 items-center flex-wrap">
      <span className="w-10 h-10 shrink-0 rounded-md bg-amber-dim border border-amber-border text-amber flex items-center justify-center"><IconPackage /></span>
      <div className="flex-[1_1_260px] min-w-0">
        <SourceLine pack={pack} hasLoadouts={loadouts.length > 0} />
        <p className="text-body-sm text-text-mid">Changes here stay with this trip. Your saved loadouts don't change.</p>
      </div>
      {loadouts.length > 0 && (
        <div className="flex gap-2 items-center flex-wrap">
          <label className="sr-only" htmlFor="pack-loadout">Start from a loadout</label>
          <select id="pack-loadout" value={choice} onChange={(e) => setChoice(e.target.value)} className="min-h-10 pl-2.5 pr-8 rounded-md border border-border bg-surface-2 text-text text-body-sm">
            <option value="">{pack ? 'Start from another…' : 'Pick a loadout…'}</option>
            {loadouts.map((l) => <option key={l._id} value={l._id}>{l.name}{l.isDefault ? ' ★' : ''}</option>)}
          </select>
          <button type="button" className="btn btn-sm btn-primary" disabled={!chosen || packLoadout.isPending} onClick={() => (pack?.items.length ? setConfirming(true) : start())}>
            Use it
          </button>
        </div>
      )}
      {packLoadout.isError && !confirming && <p role="alert" className="basis-full font-mono text-caption text-red">{SWITCH_FAILED}</p>}
      {confirming && chosen && (
        <ConfirmDialog
          title={`Start from ${chosen.name}?`}
          body={<p className="text-body-sm text-text-mid">This replaces your pack for this trip, including anything you added or left home.</p>}
          confirmLabel="Replace my pack"
          pendingLabel="Replacing…"
          isPending={packLoadout.isPending}
          error={packLoadout.isError ? (extractApiError(packLoadout.error) ?? SWITCH_FAILED) : undefined}
          onConfirm={start}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  )
}

function SourceLine({ pack, hasLoadouts }: { pack: Pack | null; hasLoadouts: boolean }) {
  if (pack?.sourceLoadoutName) {
    return <div className="font-semibold text-body">Started from <span className="text-amber">{pack.sourceLoadoutName}</span></div>
  }
  if (pack) return <div className="font-semibold text-body">Packed from your closet</div>
  if (hasLoadouts) return <div className="font-semibold text-body">Pick a loadout to start your pack</div>
  return (
    <div className="font-semibold text-body">
      No loadouts yet. <Link to="/gear" className="text-amber hover:text-amber-hover">Build one on the Gear page</Link>, or add from your closet below.
    </div>
  )
}
