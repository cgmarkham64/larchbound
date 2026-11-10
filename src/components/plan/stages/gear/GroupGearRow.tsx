import type { GroupItem } from '../../../../lib/planGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../../../lib/units'
import { IconX, ICON_SM } from '../../../icons'
import { GEAR_CATEGORY_LABELS } from '../../../gear/gear.constants'
import { lineGrams } from './gearStage.helpers'
import type { Carrier } from './PartyView'

interface Props {
  item: GroupItem
  carriers: Carrier[]
  /** Omitted for viewers, who see who carries what but can't change it. */
  onCarrier?: (sub: string) => void
  onRemove?: () => void
}

export function GroupGearRow({ item, carriers, onCarrier, onRemove }: Props) {
  const sys = useUnitSystem()
  const qty = item.qty > 1 ? ` × ${item.qty}` : ''
  return (
    <li className="flex items-center gap-3.5 px-[18px] py-2.5 border-t border-border flex-wrap">
      <span className="flex-[1_1_220px] min-w-0">
        <span className="block text-body-sm">{item.name}{qty}</span>
        <span className="block text-fine text-text-dim">{GEAR_CATEGORY_LABELS[item.category]}{item.carriedBySub ? '' : ' · Nobody carrying it yet'}</span>
      </span>
      <span className="flex-[0_0_64px] text-right font-mono text-fine">{fmtItemWeight(lineGrams(item), sys)}</span>
      <span role="radiogroup" aria-label={`Who carries ${item.name}`} className="inline-flex border border-border rounded-md overflow-hidden flex-wrap">
        {carriers.map((c) => {
          const on = item.carriedBySub === c.sub
          return (
            <button
              key={c.sub}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!onCarrier}
              onClick={() => onCarrier?.(c.sub)}
              className={`min-w-14 min-h-9 px-2.5 border-none text-fine enabled:cursor-pointer ${on ? 'bg-amber-dim text-amber' : 'bg-transparent text-text-mid enabled:hover:text-text'}`}
            >
              {c.name}
            </button>
          )
        })}
      </span>
      {onRemove && <button type="button" aria-label={`Remove ${item.name}`} className="btn-icon-action del" onClick={onRemove}><IconX size={ICON_SM} /></button>}
    </li>
  )
}
