import { useState } from 'react'
import type { StageBodyProps } from '../../types'
import { MoonLoader } from '../../../ui/MoonLoader'
import { GearViewTabs, type GearView } from './GearViewTabs'
import { MyPackView } from './MyPackView'
import { PartyView } from './PartyView'
import { useGearStage } from './useGearStage'

// My pack is the caller's own, saved per person; Party (shared trips only)
// shows everyone's weights and the group gear, saved with the plan.
export function GearStage(props: StageBodyProps) {
  const tripId = props.trip?._id ?? ''
  const state = useGearStage(tripId, props)
  const [view, setView] = useState<GearView>('pack')
  const shared = (props.trip?.sharedWith?.length ?? 0) > 0

  if (state.pack.isError) {
    return <div className="flex-1 flex items-center justify-center p-8 text-body-sm text-text-dim">Couldn't load your pack. Refresh to try again.</div>
  }
  if (state.pack.isPending || !props.trip) {
    return <div className="flex-1 flex items-center justify-center"><MoonLoader /></div>
  }

  return (
    <div className="flex-1 overflow-y-auto p-8 pb-20 flex flex-col gap-[18px]">
      {shared && <GearViewTabs view={view} onView={setView} />}
      {shared && view === 'party'
        ? <PartyView tripId={tripId} trip={props.trip} state={state} canEdit={props.canEdit ?? true} />
        : <MyPackView tripId={tripId} state={state} canEdit={props.canEdit ?? true} onJump={props.onJump} shared={shared} />}
    </div>
  )
}
