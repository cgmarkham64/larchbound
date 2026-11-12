import type { StageBodyProps } from '../../types'
import { useAuthStore } from '../../../../store/auth'
import type { PackedItem } from '../../../../lib/planGear'
import { groupItemFromPacked } from './gearStage.helpers'
import { CanisterBanner } from './CanisterBanner'
import { ConditionsBanner } from './ConditionsBanner'
import { PackList } from './PackList'
import { PackRail } from './PackRail'
import { PackSourceCard } from './PackSourceCard'
import type { GearStageState } from './useGearStage'

interface Props {
  tripId: string
  state: GearStageState
  /** For the shared parts (the conditions tick); everyone edits their own pack. */
  canEdit: boolean
  onJump: StageBodyProps['onJump']
  shared: boolean
}

export function MyPackView({ tripId, state, canEdit, onJump, shared }: Props) {
  const pack = state.pack.data ?? null
  const me = useAuthStore((s) => s.user?.id)
  const toggleConditions = canEdit ? state.toggleGearAdjusted : undefined
  // Group gear is shared, so only an editor on a shared trip can move things into it.
  const share = canEdit && shared
    ? (item: PackedItem) => state.setGroupItems([...state.groupItems, groupItemFromPacked(item, me ?? null)])
    : undefined
  return (
    <div className="grid gap-7 grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-4 min-w-0">
        {shared && <p className="text-fine text-text-dim">Your pack only. Partners see its weight, not what's in it.</p>}
        {!pack && <PackSourceCard tripId={tripId} />}
        <CanisterBanner need={state.bearCanNeed} pack={pack} groupItems={state.groupItems} onJump={onJump} />
        <ConditionsBanner
          risk={state.departureRisk}
          factors={state.departureFactors}
          gearAdjusted={state.gearAdjusted}
          onJump={onJump}
        />
        <PackList tripId={tripId} pack={pack} groupGearIds={new Set(state.groupItems.flatMap((i) => (i.gearItemId ? [i.gearItemId] : [])))} onShare={share} />
      </div>
      <PackRail tripId={tripId} pack={pack} state={state} shared={shared} onToggleConditions={toggleConditions} />
    </div>
  )
}
