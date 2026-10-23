import { useMemo, useState } from 'react'
import type { Stage, PlanData, PlanMeta, StageId } from './types'
import type { StageChecklists } from './stageChecklists'
import { BackToPlanningDialog } from './BackToPlanningDialog'
import { PlanOverviewHeader } from './PlanOverviewHeader'
import { PlanOverviewPipeline } from './PlanOverviewPipeline'
import { PlanOverviewStagePanel } from './PlanOverviewStagePanel'
import { PlanOverviewComingUp } from './PlanOverviewComingUp'
import { nextUpStage, upcomingDates, OVERVIEW_COLUMN } from './planOverview.helpers'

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
  const [nowMs] = useState(() => Date.now())

  const nextUp = nextUpStage(stages)
  const selected = stages.find(s => s.id === selectedId) ?? nextUp
  const dates = useMemo(() => upcomingDates(plan, nowMs), [plan, nowMs])

  return (
    <>
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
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
              onSelect={setSelectedId}
              onOpen={onJump}
            />
            <PlanOverviewStagePanel
              stage={selected}
              items={checklists[selected.id] ?? null}
              isNextUp={selected.id === nextUp.id}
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
