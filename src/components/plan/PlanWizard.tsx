import { useMemo, useState } from 'react'
import type { StageId } from './types'
import { createStages } from './constants'
import { PlanWizardShell } from './PlanWizardShell'
import { RouteStage } from './stages/route/RouteStage'
import { WeatherStage } from './stages/weather/WeatherStage'
import { PermitsStage } from './stages/permits/PermitsStage'
import { FoodStage } from './stages/food/FoodStage'
import { GearStage } from './stages/gear/GearStage'
import { DepartStage } from './stages/depart/DepartStage'
import { JournalStage } from './stages/journal/JournalStage'
import { MoonLoader } from '../ui/MoonLoader'
import { ConfirmCompleteModal } from './ConfirmCompleteModal'
import { usePlan, useUpdatePlan } from '../../hooks/usePlans'
import { useMyFood } from '../../hooks/useMyFood'
import { useMyGear } from '../../hooks/useMyGear'
import { useJournalDays } from '../../hooks/useJournalDays'
import { useAuthStore } from '../../store/auth'
import { PlanAccessError } from './PlanAccessError'
import { buildMeta, planFrom, planLoadFailure } from './planWizard.helpers'
import { deriveAccess } from '../../lib/tripAccess'
import { useAutosave } from './useAutosave'
import { useChecklistContext, useStageProgress, useStageChange, useCompletionGate } from './planWizard.hooks'
import type { StageBodyProps } from './types'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export type { SaveState } from './autosaveQueue'

const BASE_STAGES = createStages()

const STAGE_COMPONENTS: Record<StageId, React.ComponentType<StageBodyProps>> = {
  route:   RouteStage,
  weather: WeatherStage,
  permits: PermitsStage,
  food:    FoodStage,
  gear:    GearStage,
  depart:  DepartStage,
  journal: JournalStage,
}

export function PlanWizard({ planId, initialStage }: { planId: string; initialStage?: number }) {
  const { data: savedPlan, isLoading, isError, error } = usePlan(planId)
  const { mutateAsync: doUpdate } = useUpdatePlan()
  const { data: myFood, isLoading: myFoodLoading } = useMyFood(planId)
  const { data: journalEntries = [] } = useJournalDays(planId)
  // The first load copies in the person's default loadout (server-side), so Gear's progress shows from the start.
  const { data: myGear } = useMyGear(planId)
  const userId = useAuthStore((s) => s.user?.id)
  useDocumentTitle(savedPlan?.title, 'Plan')

  const [showEditDetails, setShowEditDetails] = useState(false)

  const plan = useMemo(() => planFrom(savedPlan), [savedPlan])
  const checklistCtx = useChecklistContext(planId, savedPlan?.waypoints, myFood, myGear)
  const { saveState, handleChange, handleMyFoodChange } = useAutosave(planId, doUpdate)
  const { view, setView, stageIdx, setStageIdx, stages, checklists, totalDone, totalAll, handleProgress, dropStaleProgress, jumpTo } =
    useStageProgress(BASE_STAGES, plan, checklistCtx, initialStage)
  const handleStageChange = useStageChange(handleChange, dropStaleProgress)
  const { confirmComplete, setConfirmComplete, handleStatusChange } =
    useCompletionGate(planId, doUpdate, journalEntries.length)

  if (isError) {
    return <PlanAccessError failure={planLoadFailure(error)} />
  }

  if (isLoading || myFoodLoading || !savedPlan) {
    return (
      <div className="flex h-full items-center justify-center w-full">
        <MoonLoader />
      </div>
    )
  }

  const meta = buildMeta(savedPlan)
  const { isOwner, canEdit } = deriveAccess(savedPlan, userId)

  const activeStage = stages[stageIdx]
  if (!activeStage) return null
  const StageBody = STAGE_COMPONENTS[activeStage.id]

  return (
    <>
      <PlanWizardShell
        stages={stages}
        checklists={checklists}
        meta={meta}
        stageIdx={stageIdx}
        view={view}
        totalDone={totalDone}
        totalAll={totalAll}
        setView={setView}
        setStageIdx={setStageIdx}
        showEditDetails={showEditDetails}
        setShowEditDetails={setShowEditDetails}
        planId={planId}
        savedPlan={savedPlan}
        jumpTo={jumpTo}
        plan={plan}
        isOwner={isOwner}
        canEdit={canEdit}
        onStatusChange={handleStatusChange}
        activeStage={activeStage}
        StageBody={StageBody}
        saveState={saveState}
        onChange={handleStageChange}
        onProgress={handleProgress}
        myFood={myFood}
        onMyFoodChange={handleMyFoodChange}
      />

      {confirmComplete && (
        <ConfirmCompleteModal
          onAddEntries={() => { setConfirmComplete(false); jumpTo('journal') }}
          onCompleteAnyway={() => { doUpdate({ id: planId, body: { status: 'complete' } }); setConfirmComplete(false) }}
        />
      )}
    </>
  )
}
