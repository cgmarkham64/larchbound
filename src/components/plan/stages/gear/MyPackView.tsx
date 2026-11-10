import type { StageBodyProps } from '../../types'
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
  const toggleConditions = canEdit ? state.toggleGearAdjusted : undefined
  return (
    <div className="grid gap-7 grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-4 min-w-0">
        {shared && <p className="text-fine text-text-dim">Your pack only. Partners see its weight, not what's in it.</p>}
        <PackSourceCard tripId={tripId} pack={pack} />
        <CanisterBanner need={state.bearCanNeed} pack={pack} groupItems={state.groupItems} onJump={onJump} />
        <ConditionsBanner
          risk={state.departureRisk}
          gearAdjusted={state.gearAdjusted}
          onToggle={toggleConditions}
          onJump={onJump}
        />
        <PackList tripId={tripId} pack={pack} groupGearIds={new Set(state.groupItems.flatMap((i) => (i.gearItemId ? [i.gearItemId] : [])))} />
      </div>
      <PackRail tripId={tripId} pack={pack} state={state} shared={shared} onToggleConditions={toggleConditions} />
    </div>
  )
}
