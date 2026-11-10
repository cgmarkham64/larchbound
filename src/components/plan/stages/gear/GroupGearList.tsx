import { useState } from 'react'
import type { GearItem } from '../../../../lib/gear'
import type { GroupItem } from '../../../../lib/planGear'
import { AddGroupItemForm } from './AddGroupItemForm'
import { ClosetPickerDialog } from './ClosetPickerDialog'
import { GroupGearRow } from './GroupGearRow'
import { groupItemFromCloset, type Carrier } from './gearStage.helpers'

interface Props {
  items: GroupItem[]
  carriers: Carrier[]
  me: string | undefined
  /** Closet items in the caller's own pack — one thing can't be both, or its weight counts twice. */
  packedIds: Set<string>
  /** Omitted for viewers. */
  onChange?: (items: GroupItem[]) => void
}

type Adding = 'closet' | 'typed' | null

const PACKED_HINT = "Gear in your pack isn't listed here. To share it, use the group button on its row in My pack."

/** Shared gear; each item's weight counts toward whoever carries it. */
export function GroupGearList({ items, carriers, me, packedIds, onChange }: Props) {
  const [adding, setAdding] = useState<Adding>(null)
  const add = (item: GroupItem) => onChange?.([...items, item])
  const update = (id: string, patch: Partial<GroupItem>) => onChange?.(items.map((i) => (i.id === id ? { ...i, ...patch } : i)))
  const remove = (id: string) => onChange?.(items.filter((i) => i.id !== id))
  const fromCloset = (gear: GearItem) => add(groupItemFromCloset(gear, me ?? null))
  const excluded = new Set([...packedIds, ...items.flatMap((i) => (i.gearItemId ? [i.gearItemId] : []))])

  return (
    <section aria-labelledby="group-h" className="bg-surface border border-border rounded-lg overflow-hidden">
      <div className="flex justify-between items-center px-[18px] py-3.5 gap-2.5 flex-wrap">
        <div>
          <h2 id="group-h" className="font-heading text-sub font-bold">Group gear</h2>
          <p className="text-fine text-text-mid">Each item counts toward whoever carries it.</p>
        </div>
        {onChange && (
          <div className="flex gap-2">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAdding('closet')}>+ From my closet</button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setAdding('typed')}>+ Something else</button>
          </div>
        )}
      </div>
      {adding === 'typed' && <AddGroupItemForm carrierSub={me ?? null} onAdd={(item) => { add(item); setAdding(null) }} onCancel={() => setAdding(null)} />}
      {items.length > 0
        ? <ul className="list-none m-0 p-0">{items.map((item) => (
          <GroupGearRow key={item.id} item={item} carriers={carriers} onCarrier={onChange ? (sub) => update(item.id, { carriedBySub: sub }) : undefined} onRemove={onChange ? () => remove(item.id) : undefined} />
        ))}</ul>
        : <p className="px-[18px] py-4 border-t border-border text-body-sm text-text-mid">No group gear yet. Add the tent, stove or filter you're sharing.</p>}
      {adding === 'closet' && (
        <ClosetPickerDialog
          title="Add group gear"
          excluded={excluded}
          onPick={fromCloset}
          onClose={() => setAdding(null)}
          hint={packedIds.size > 0 ? PACKED_HINT : undefined}
        />
      )}
    </section>
  )
}
