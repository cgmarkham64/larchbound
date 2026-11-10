import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../lib/units'
import { GEAR_USES, type GearUse } from '../../../types'
import { IconMinus, IconPlus, IconX, ICON_SM } from '../../icons'
import { GEAR_CATEGORY_LABELS, GEAR_USE_LABELS } from '../gear.constants'
import { lineGrams, type LoadoutLine } from './loadout.helpers'

interface Props {
  line: LoadoutLine
  /** +1 or −1 — built on the latest quantity, so quick clicks add up. */
  onChangeQty: (delta: number) => void
  onUse: (use: GearUse) => void
  onRemove: () => void
}

const STEP_CLS = 'w-7 h-7 flex items-center justify-center border-none bg-transparent text-text-mid hover:text-text cursor-pointer disabled:opacity-40 disabled:cursor-default'

export function LoadoutEntryRow({ line, onChangeQty, onUse, onRemove }: Props) {
  const sys = useUnitSystem()
  const { entry, item } = line
  const { name, brand, category } = item.resolved
  const sub = [brand, item.retired ? 'Retired' : null].filter(Boolean).join(' · ')

  return (
    <li className="flex items-center gap-3 px-3 py-2 border-t border-border first:border-t-0 min-h-11 flex-wrap md:flex-nowrap">
      <span className="flex-[0_0_96px] whitespace-nowrap overflow-hidden text-ellipsis font-mono text-label tracking-[0.08em] uppercase text-text-dim">{GEAR_CATEGORY_LABELS[category]}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-body-sm truncate">{name}</span>
        {sub && <span className="block text-caption text-text-mid">{sub}</span>}
      </span>
      <label className="sr-only" htmlFor={`use-${entry.gearItemId}`}>How {name} travels</label>
      <select
        id={`use-${entry.gearItemId}`}
        value={entry.use}
        onChange={(e) => onUse(GEAR_USES.find((u) => u === e.target.value) ?? 'carried')}
        className="min-h-8 pl-2 pr-8 rounded-sm border border-border bg-surface-2 text-text text-fine"
      >
        {GEAR_USES.map((use) => <option key={use} value={use}>{GEAR_USE_LABELS[use]}</option>)}
      </select>
      <span className="inline-flex items-center border border-border rounded-sm">
        <button type="button" aria-label={`Fewer ${name}`} className={STEP_CLS} disabled={entry.qty <= 1} onClick={() => onChangeQty(-1)}><IconMinus size={ICON_SM} /></button>
        <span className="min-w-6 text-center font-mono text-fine">{entry.qty}</span>
        <button type="button" aria-label={`More ${name}`} className={STEP_CLS} onClick={() => onChangeQty(1)}><IconPlus size={ICON_SM} /></button>
      </span>
      <span className="flex-[0_0_64px] text-right font-mono text-fine">{fmtItemWeight(lineGrams(line), sys)}</span>
      <button type="button" aria-label={`Remove ${name}`} className="btn-icon-action del" onClick={onRemove}><IconX size={ICON_SM} /></button>
    </li>
  )
}
