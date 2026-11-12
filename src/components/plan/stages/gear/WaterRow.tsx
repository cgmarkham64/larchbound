import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtDist, fmtTotalWeight } from '../../../../lib/units'
import { IconMinus, IconPlus, ICON_SM } from '../../../icons'
import { MAX_WATER_LITERS, STEP_CLS } from '../../../gear/gear.constants'
import { fmtLiters, steppedLiters, waterGrams } from './waterCarry.helpers'

interface Props {
  liters: number
  /** What the packed water containers hold, 0 when none has a volume. */
  capacityLiters: number
  /** The longest stretch of the planned route without water, if known. */
  dryStretchMi: number | null
  onChange: (liters: number) => void
}

function CapacityNote({ liters, capacityLiters }: Pick<Props, 'liters' | 'capacityLiters'>) {
  if (capacityLiters <= 0) return null
  return liters > capacityLiters
    ? <span role="status" className="text-amber">More than your containers hold ({fmtLiters(capacityLiters)})</span>
    : <span className="text-text-dim">Containers hold {fmtLiters(capacityLiters)}</span>
}

// Water is drunk and refilled, so this is the heaviest moment: a full carry.
export function WaterRow({ liters, capacityLiters, dryStretchMi, onChange }: Props) {
  const sys = useUnitSystem()
  return (
    <>
      <dt className="text-text-mid flex flex-col gap-1.5">
        <span>Water (max carry)</span>
        <span className="flex items-center gap-2.5 flex-wrap text-fine">
          <span className="inline-flex items-center border border-border rounded-sm">
            <button type="button" aria-label="Less water" className={STEP_CLS} disabled={liters <= 0} onClick={() => onChange(steppedLiters(liters, -1))}><IconMinus size={ICON_SM} /></button>
            <output aria-label="Water carried" className="min-w-10 text-center font-mono text-text">{fmtLiters(liters)}</output>
            <button type="button" aria-label="More water" className={STEP_CLS} disabled={liters >= MAX_WATER_LITERS} onClick={() => onChange(steppedLiters(liters, 1))}><IconPlus size={ICON_SM} /></button>
          </span>
          <CapacityNote liters={liters} capacityLiters={capacityLiters} />
        </span>
        {dryStretchMi !== null && (
          <span className="text-fine text-text-dim">Longest stretch without water: {fmtDist(dryStretchMi, sys)}</span>
        )}
      </dt>
      <dd className="m-0 font-mono text-right">{fmtTotalWeight(waterGrams(liters), sys)}</dd>
    </>
  )
}
