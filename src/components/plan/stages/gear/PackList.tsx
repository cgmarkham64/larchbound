import { useState } from 'react'
import type { Pack, PackedItem } from '../../../../lib/planGear'
import { ClosetPickerDialog } from './ClosetPickerDialog'
import { PackItemRow } from './PackItemRow'
import { PackSourceLine } from './PackSourceLine'
import { usePackEdits } from './usePackEdits'

const SAVE_FAILED = "A change didn't save, so your pack was reloaded. Try it again."

interface Props {
  tripId: string
  pack: Pack | null
  /** Closet items already in the group gear — one thing can't be both, or its weight counts twice. */
  groupGearIds: Set<string>
  /** Moves an item into the group gear. Omitted on a solo trip, or for a viewer. */
  onShare?: (item: PackedItem) => void
}

/** The caller's pack for this trip, with what's staying home listed last. */
export function PackList({ tripId, pack, groupGearIds, onShare }: Props) {
  const edits = usePackEdits(tripId)
  const [picking, setPicking] = useState(false)
  const items = pack?.items ?? []
  const going = items.filter((i) => !i.leftHome)
  const ordered = [...going, ...items.filter((i) => i.leftHome)]
  // Off the pack (left home, or gone if it was added for this trip) and into the group gear.
  const share = onShare && ((item: PackedItem) => { edits.remove(item); onShare(item) })

  return (
    <section aria-labelledby="pack-h" className="bg-surface border border-border rounded-lg overflow-hidden">
      <div className="flex justify-between items-center px-[18px] py-3.5 gap-2.5 flex-wrap">
        <div className="flex flex-col gap-0.5 min-w-0">
          <h2 id="pack-h" className="font-heading text-sub font-bold">
            My pack <span className="font-mono text-fine font-normal text-text-mid">{going.length} {going.length === 1 ? 'item' : 'items'}</span>
          </h2>
          {pack && <PackSourceLine tripId={tripId} pack={pack} />}
        </div>
        <button type="button" onClick={() => setPicking(true)} className="btn btn-sm bg-amber-dim border border-amber-border text-amber hover:bg-amber-glow">+ Add from closet</button>
      </div>
      {edits.failed && <p role="alert" className="px-[18px] pb-2 font-mono text-caption text-red">{SAVE_FAILED}</p>}
      {ordered.length > 0
        ? <ul className="list-none m-0 p-0">{ordered.map((item) => <PackItemRow key={item.gearItemId} item={item} edits={edits} inGroup={groupGearIds.has(item.gearItemId)} onShare={share && (() => share(item))} />)}</ul>
        : <p className="px-[18px] py-4 border-t border-border text-body-sm text-text-mid">Nothing packed yet.</p>}
      {picking && (
        <ClosetPickerDialog
          title="Add to my pack"
          excluded={new Set([...items.map((i) => i.gearItemId), ...groupGearIds])}
          onPick={edits.add}
          onClose={() => setPicking(false)}
        />
      )}
    </section>
  )
}
