import type { Trip } from '../../../../types'
import { useGearParty } from '../../../../hooks/useMyGear'
import { useAuthStore } from '../../../../store/auth'
import { MoonLoader } from '../../../ui/MoonLoader'
import { GearChecklistPanel } from './GearChecklistPanel'
import { GroupGearList } from './GroupGearList'
import { ImbalanceNote } from './ImbalanceNote'
import { PartyWeights } from './PartyWeights'
import { carriersOf, groupGramsFor, packTotals, YOU } from './gearStage.helpers'
import type { GearStageState } from './useGearStage'
import { waterGrams } from './waterCarry.helpers'

interface Props {
  tripId: string
  trip: Trip
  state: GearStageState
  /** Group gear is shared, so only editors change it. */
  canEdit: boolean
}

export function PartyView({ tripId, trip, state, canEdit }: Props) {
  const me = useAuthStore((s) => s.user?.id)
  const { data, isPending, isError } = useGearParty(tripId, true)
  const carriers = carriersOf(trip, me)
  // Group gear and the caller's own pack come from what's on screen, so a change shows before it's saved.
  const myTotals = { ...packTotals(state.pack.data?.items ?? []), waterGrams: waterGrams(state.pack.data?.waterLiters ?? 0) }
  const members = (data ?? []).map((m) => ({
    ...m,
    ...(m.sub === me ? { ...myTotals, name: YOU, hasPack: Boolean(state.pack.data) } : {}),
    groupGrams: groupGramsFor(state.groupItems, m.sub),
  }))

  return (
    <div className="grid gap-7 grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-[18px] min-w-0">
        {isPending && <div className="flex justify-center py-6"><MoonLoader /></div>}
        {isError && <p className="text-body-sm text-text-dim">Couldn't load the party's pack weights. Refresh to try again.</p>}
        {data && <PartyWeights members={members} />}
        {data && <ImbalanceNote members={members} />}
        <GroupGearList
          items={state.groupItems}
          carriers={carriers}
          me={me}
          packedIds={new Set((state.pack.data?.items ?? []).filter((i) => !i.leftHome).map((i) => i.gearItemId))}
          onChange={canEdit ? state.setGroupItems : undefined}
        />
      </div>
      <aside aria-label="Gear checklist">
        <GearChecklistPanel checklist={state.checklist} onToggleConditions={canEdit ? state.toggleGearAdjusted : undefined} />
      </aside>
    </div>
  )
}
