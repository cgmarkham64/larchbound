import { useMemo, useState } from 'react'
import type { Stage, PlanData, PlanMeta, StageId } from './types'
import type { StageChecklists } from './stageChecklists'
import { BackToPlanningDialog } from './BackToPlanningDialog'
import { PlanOverviewHeader } from './PlanOverviewHeader'
import { PlanOverviewPipeline } from './PlanOverviewPipeline'
import { PlanOverviewStagePanel, type SlideFrom } from './PlanOverviewStagePanel'
import { PlanOverviewComingUp } from './PlanOverviewComingUp'
import { nextUpStage, upcomingDates, OVERVIEW_COLUMN } from './planOverview.helpers'
import { PhotoBackdrop } from '../ui/PhotoBackdrop'
import { BACKDROP_FADE, BACKDROP_PHOTOS } from '../ui/backdropPhotos'

interface PlanOverviewProps {
  stages: Stage[]
  checklists: StageChecklists
  trip: PlanMeta
  totalDone: number
  totalAll: number
  onJump: (id: string) => void
  plan: PlanData
  tripStatus?: string
  isOwner?: boolean
  onStatusChange?: (newStatus: string) => void
  onEditDetails?: () => void
}

export function PlanOverview({
  stages, checklists, trip, totalDone, totalAll, onJump, plan, tripStatus, isOwner, onStatusChange, onEditDetails,
}: PlanOverviewProps) {
  const [confirmBack, setConfirmBack] = useState(false)
  const [selectedId, setSelectedId] = useState<StageId | null>(null)
  const [slideFrom, setSlideFrom] = useState<SlideFrom | undefined>(undefined)
  const [nowMs] = useState(() => Date.now())

  const nextUp = nextUpStage(stages)
  const selected = stages.find(s => s.id === selectedId) ?? nextUp
  function selectStage(id: StageId) {
    const from = stages.findIndex(s => s.id === selected.id)
    const to = stages.findIndex(s => s.id === id)
    if (from === to) return
    setSlideFrom(to > from ? 'right' : 'left')
    setSelectedId(id)
  }

  const dates = useMemo(() => upcomingDates(plan, nowMs), [plan, nowMs])

  return (
    <>
      <main className="relative isolate flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Behind the header and stage pipeline, fading out above the stage panel */}
        <PhotoBackdrop
          photo={BACKDROP_PHOTOS.meadowTrack}
          className={`inset-x-0 top-0 h-[460px] ${BACKDROP_FADE.bottom}`}
          imgClassName="opacity-45 object-[50%_40%]"
          sizes="(min-width: 1024px) 90vw, 100vw"
          eager
        />
        {/* Darkens the photo behind the header's small dim text and the stage row's counts, lighter between */}
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[460px] -z-10 bg-linear-to-b from-bg/50 via-bg/15 via-25% to-bg/60 to-60%" />
        <PlanOverviewHeader
          trip={trip}
          totalDone={totalDone}
          totalAll={totalAll}
          tripStatus={tripStatus}
          isOwner={isOwner}
          onStatusChange={onStatusChange}
          onBackClick={() => setConfirmBack(true)}
          onEditDetails={onEditDetails}
        />

        <div className="px-8 py-6 pb-10">
          <div className={`${OVERVIEW_COLUMN} flex flex-col gap-5`}>
            <PlanOverviewPipeline
              stages={stages}
              selectedId={selected.id}
              onSelect={selectStage}
              onOpen={onJump}
            />
            <PlanOverviewStagePanel
              stage={selected}
              items={checklists[selected.id] ?? null}
              isNextUp={selected.id === nextUp.id}
              slideFrom={slideFrom}
              onOpen={() => onJump(selected.id)}
            />
            <PlanOverviewComingUp dates={dates} onJump={onJump} />
          </div>
        </div>
      </main>

      {confirmBack && (
        <BackToPlanningDialog
          onCancel={() => setConfirmBack(false)}
          onConfirm={() => { onStatusChange?.('planning'); setConfirmBack(false) }}
        />
      )}
    </>
  )
}
