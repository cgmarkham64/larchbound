import { useState } from 'react'
import type { GearItem } from '../../../lib/gear'
import type { Loadout } from '../../../lib/loadouts'
import { useCreateLoadout, useLoadouts } from '../../../hooks/useLoadouts'
import { extractApiError } from '../../../lib/utils'
import { MoonLoader } from '../../ui/MoonLoader'
import { LoadoutList } from './LoadoutList'
import { LoadoutEditor } from './LoadoutEditor'
import { ClosetPicker } from './ClosetPicker'
import { useLoadoutEdits } from './useLoadoutEdits'
import { closetById } from './loadout.helpers'

const NEW_LOADOUT_NAME = 'New loadout'

/** "New loadout", or "New loadout 2", 3… if that's taken. */
function unusedName(loadouts: Loadout[]): string {
  const taken = new Set(loadouts.map((l) => l.name))
  let n = 1
  while (taken.has(n === 1 ? NEW_LOADOUT_NAME : `${NEW_LOADOUT_NAME} ${n}`)) n += 1
  return n === 1 ? NEW_LOADOUT_NAME : `${NEW_LOADOUT_NAME} ${n}`
}

interface BuilderProps {
  loadout: Loadout
  closet: GearItem[]
  byId: Map<string, GearItem>
  onAddGear: () => void
  onDeleted: () => void
}

function Builder({ loadout, closet, byId, onAddGear, onDeleted }: BuilderProps) {
  const edits = useLoadoutEdits(loadout)
  return (
    <>
      <LoadoutEditor loadout={loadout} closetById={byId} edits={edits} onDeleted={onDeleted} />
      <ClosetPicker loadout={loadout} closet={closet} onAdd={edits.addItem} onAddGear={onAddGear} />
    </>
  )
}

// The Loadouts tab: your loadouts | the open one | your closet to add from.
export function LoadoutsView({ closet, onAddGear }: { closet: GearItem[]; onAddGear: () => void }) {
  const { data: loadouts, isLoading, isError } = useLoadouts()
  const create = useCreateLoadout()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  if (isLoading) return <div className="flex justify-center py-16"><MoonLoader /></div>
  if (isError || !loadouts) return <p role="alert" className="text-body-sm text-red">Couldn't load your loadouts. Try refreshing.</p>

  const newLoadout = () => create.mutate({ name: unusedName(loadouts) }, { onSuccess: (created) => setSelectedId(created._id) })
  const createError = create.isError ? <p role="alert" className="text-body-sm text-red">{extractApiError(create.error) ?? "Couldn't create a loadout — try again."}</p> : null
  const selected = loadouts.find((l) => l._id === selectedId) ?? loadouts.find((l) => l.isDefault) ?? loadouts[0]
  const byId = closetById(closet)

  if (!selected) {
    return (
      <div className="px-6 py-12 text-center border border-dashed border-border rounded-xl">
        <p className="font-heading text-sub font-bold mb-1">Build your first loadout</p>
        <p className="text-body-sm text-text-mid mb-4">Pick gear from your closet for a kind of trip. Your first loadout is the default each new trip starts from.</p>
        {createError}
        <button type="button" className="btn btn-primary" onClick={newLoadout} disabled={create.isPending}>New loadout</button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {createError}
      <div className="flex flex-wrap gap-5 items-start">
        <LoadoutList loadouts={loadouts} closetById={byId} selectedId={selected._id} onSelect={setSelectedId} onNew={newLoadout} creating={create.isPending} />
        <Builder key={selected._id} loadout={selected} closet={closet} byId={byId} onAddGear={onAddGear} onDeleted={() => setSelectedId(null)} />
      </div>
    </div>
  )
}
