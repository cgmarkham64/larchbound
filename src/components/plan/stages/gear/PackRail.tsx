import type { Pack } from '../../../../lib/planGear'
import { useGearParty, useSaveWater } from '../../../../hooks/useMyGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fmtTotalWeight } from '../../../../lib/units'
import { useAuthStore } from '../../../../store/auth'
import { CheckItem } from '../../CheckItem'
import { Ring } from '../../Ring'
import { CONDITIONS_ITEM } from './gearChecklist.helpers'
import { carriedGrams, groupGramsFor, packTotals } from './gearStage.helpers'
import type { GearStageState } from './useGearStage'
import { WaterRow } from './WaterRow'
import { waterCapacityLiters, waterGrams } from './waterCarry.helpers'

const RING_SIZE = 44

interface Props {
  tripId: string
  pack: Pack | null
  state: GearStageState
  shared: boolean
  /** Omitted for viewers: the conditions tick is shared by the party. */
  onToggleConditions?: () => void
}

function WeightRow({ label, grams, dim = false }: { label: string; grams: number; dim?: boolean }) {
  const sys = useUnitSystem()
  return (
    <>
      <dt className={dim ? 'text-text-dim border-t border-border pt-2' : 'text-text-mid'}>{label}</dt>
      <dd className={`m-0 font-mono text-right ${dim ? 'text-text-dim border-t border-border pt-2' : ''}`}>{fmtTotalWeight(grams, sys)}</dd>
    </>
  )
}

export function PackRail({ tripId, pack, state, shared, onToggleConditions }: Props) {
  const sys = useUnitSystem()
  const me = useAuthStore((s) => s.user?.id)
  const { data: members } = useGearParty(tripId, true)
  const totals = packTotals(pack?.items ?? [])
  const groupGrams = groupGramsFor(state.groupItems, me)
  const foodGrams = members?.find((m) => m.sub === me)?.foodGrams ?? 0
  const liters = pack?.waterLiters ?? 0
  const saveWater = useSaveWater(tripId)
  const done = state.checklist.filter((c) => c.done).length

  return (
    <aside aria-label="Pack weight" className="flex flex-col gap-3.5">
      <section className="bg-surface border border-border rounded-lg p-[18px] flex flex-col gap-3">
        <h2 className="font-mono text-label font-medium tracking-[0.14em] uppercase text-text-mid">On your back</h2>
        <div className="font-mono text-hero text-amber leading-tight">{fmtTotalWeight(carriedGrams({ ...totals, groupGrams, foodGrams, waterGrams: waterGrams(liters) }), sys)}</div>
        <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-y-2 text-body-sm">
          <WeightRow label="Base" grams={totals.baseGrams} />
          {shared && <WeightRow label="Group gear" grams={groupGrams} />}
          <WeightRow label="Food (whole trip)" grams={foodGrams} />
          <WeightRow label="Consumables" grams={totals.consumableGrams} />
          {pack && (
            <WaterRow liters={liters} capacityLiters={waterCapacityLiters(pack.items)} dryStretchMi={state.dryStretchMi} onChange={saveWater} />
          )}
          <WeightRow label="Worn (not carried)" grams={totals.wornGrams} dim />
        </dl>
      </section>

      <section className="bg-surface border border-border rounded-lg p-[18px] flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <Ring done={done} total={state.checklist.length} size={RING_SIZE} />
          <div>
            <div className="font-heading font-bold text-body-lg">Ready to pack</div>
            <div className="font-mono text-caption text-text-mid">{done} of {state.checklist.length}</div>
          </div>
        </div>
        {state.checklist.map((c) => (
          <CheckItem key={c.text} text={c.text} done={c.done} onToggle={c.text === CONDITIONS_ITEM ? onToggleConditions : undefined} />
        ))}
      </section>
    </aside>
  )
}
