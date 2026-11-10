import { useState } from 'react'
import type { GearItem } from '../../../lib/gear'
import type { Loadout } from '../../../lib/loadouts'
import { useDeleteLoadout } from '../../../hooks/useLoadouts'
import { extractApiError } from '../../../lib/utils'
import { ConfirmDialog } from '../../trip/ConfirmDialog'
import { LoadoutHeader } from './LoadoutHeader'
import { LoadoutTotals } from './LoadoutTotals'
import { LoadoutEntryRow } from './LoadoutEntryRow'
import { loadoutLines } from './loadout.helpers'
import type { LoadoutEdits } from './useLoadoutEdits'

interface Props {
  loadout: Loadout
  closetById: Map<string, GearItem>
  edits: LoadoutEdits
  onDeleted: () => void
}

function DeleteLoadoutConfirm({ loadout, onClose, onDeleted }: { loadout: Loadout; onClose: () => void; onDeleted: () => void }) {
  const remove = useDeleteLoadout()
  return (
    <ConfirmDialog
      title="Delete this loadout?"
      body={<p className="text-body-sm text-text-mid">{loadout.name} is deleted. Your closet and past trips aren't changed.</p>}
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      isPending={remove.isPending}
      error={remove.isError ? extractApiError(remove.error) ?? 'Deleting failed — try again.' : undefined}
      onConfirm={() => remove.mutate(loadout._id, { onSuccess: onDeleted })}
      onClose={onClose}
    />
  )
}

// The middle pane: one loadout's name, totals and items.
export function LoadoutEditor({ loadout, closetById, edits, onDeleted }: Props) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const lines = loadoutLines(loadout, closetById)

  return (
    <section aria-label={loadout.name} className="flex-[999_1_420px] min-w-0 border border-border rounded-xl bg-surface p-5 flex flex-col gap-4">
      {/* Keyed by the saved text too, so a rejected rename doesn't stay in the box. */}
      <LoadoutHeader
        key={`${loadout._id}:${loadout.name}:${loadout.description ?? ''}`}
        loadout={loadout}
        onRename={edits.rename}
        onDescribe={edits.describe}
        onMakeDefault={edits.makeDefault}
        onDelete={() => setConfirmingDelete(true)}
      />
      {edits.failed && <p role="alert" className="text-body-sm text-red">A change didn't save — this shows what's saved now. Try it again.</p>}
      <LoadoutTotals lines={lines} />
      {lines.length === 0 ? (
        <p className="px-4 py-8 text-center text-body-sm text-text-mid border border-dashed border-border rounded-md">
          Empty so far — add gear from your closet.
        </p>
      ) : (
        <ul className="list-none m-0 p-0 border border-border rounded-md overflow-hidden">
          {lines.map((line) => (
            <LoadoutEntryRow
              key={line.entry.gearItemId}
              line={line}
              onChangeQty={(delta) => edits.changeQty(line.entry.gearItemId, delta)}
              onUse={(use) => edits.setUse(line.entry.gearItemId, use)}
              onRemove={() => edits.removeItem(line.entry.gearItemId)}
            />
          ))}
        </ul>
      )}
      {confirmingDelete && <DeleteLoadoutConfirm loadout={loadout} onClose={() => setConfirmingDelete(false)} onDeleted={onDeleted} />}
    </section>
  )
}
