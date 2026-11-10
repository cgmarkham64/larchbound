import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import type { GearItem } from '../../../../lib/gear'
import { useGearItems } from '../../../../hooks/useGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../../lib/units'
import { Modal } from '../../../ui/Modal'
import { IconGearCategory, IconPlus, IconSearch, IconX, ICON_MD } from '../../../icons'
import { pickableCloset } from './gearStage.helpers'

interface Props {
  title: string
  /** Closet item ids that can't be picked again. */
  excluded: Set<string>
  onPick: (item: GearItem) => void
  onClose: () => void
  /** Explains anything left out of the list. */
  hint?: string
}

/** Picks items from the caller's closet; stays open so several can be added in a row. */
export function ClosetPickerDialog({ title, excluded, onPick, onClose, hint }: Props) {
  const sys = useUnitSystem()
  const { data: closet = [], isPending } = useGearItems()
  const [filter, setFilter] = useState('')
  const items = pickableCloset(closet, excluded, filter)

  return (
    <Modal label={title} onClose={onClose} panelClassName="bg-surface border border-border rounded-lg w-full max-w-[440px] mx-4 p-5 flex flex-col gap-3 max-h-[80vh]">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-heading text-sub font-bold">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="btn-icon-action"><IconX /></button>
      </div>
      <label className="flex items-center gap-2 min-h-10 px-2.5 border border-border rounded-md bg-surface-2 text-text-dim">
        <IconSearch />
        <span className="sr-only">Filter your closet</span>
        <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" autoFocus className="flex-1 min-w-0 bg-transparent border-none outline-none text-text text-body-sm" />
      </label>
      {hint && <p className="text-fine text-text-mid">{hint}</p>}
      <ul className="list-none m-0 p-0 flex flex-col gap-1.5 overflow-y-auto">
        {items.map((item) => (
          <li key={item._id} className="flex items-center gap-2.5 px-2.5 py-2 border border-border rounded-md">
            <span className="text-text-dim"><IconGearCategory category={item.resolved.category} size={ICON_MD} /></span>
            <span className="flex-1 min-w-0">
              <span className="block text-body-sm truncate">{item.resolved.name}</span>
              <span className="block font-mono text-caption text-text-mid">{fmtItemWeight(item.resolved.weightGrams, sys)}</span>
            </span>
            <button type="button" aria-label={`Add ${item.resolved.name}`} onClick={() => onPick(item)} className="w-9 h-9 flex items-center justify-center rounded-md border border-amber-border bg-amber-dim text-amber cursor-pointer hover:bg-amber-glow">
              <IconPlus />
            </button>
          </li>
        ))}
        {!isPending && items.length === 0 && (
          <li className="text-body-sm text-text-mid px-1">{filter ? 'Nothing matches.' : 'Nothing left in your closet to add.'}</li>
        )}
      </ul>
      <Link to="/gear" className="btn-text text-amber hover:text-amber-hover self-start">Not in your closet? Add gear</Link>
    </Modal>
  )
}
