import { useCallback, useMemo, useState } from 'react'
import type { PlanData, PlanView, Stage, StageId } from './types'
import { computeStages } from './planWizard.helpers'
import { stageKeys } from './autosaveQueue'
import { allStageChecklists, type ChecklistContext } from './stageChecklists'
import type { useUpdatePlan } from '../../hooks/usePlans'
import type { StoredFood } from '../../lib/planFood'
import type { Pack } from '../../lib/planGear'
import { useMyDepart } from '../../hooks/useMyDepart'
import { useAuthStore } from '../../store/auth'
import type { Trip } from '../../types'

type DoUpdate = ReturnType<typeof useUpdatePlan>['mutateAsync']

export function useChecklistContext(
  planId: string, waypoints: Trip['waypoints'], myFood: StoredFood | null | undefined, myGear: Pack | null | undefined,
): ChecklistContext {
  const macroDefaults = useAuthStore((s) => s.user?.preferences?.macroTargets)
  const { data: myDepart } = useMyDepart(planId)
  return useMemo(() => ({
    resupplyWaypointIds: (waypoints ?? []).filter(w => w.type === 'resupply').map(w => w.id),
    macroDefaults,
    myFood,
    myGear,
    myDepart,
  }), [waypoints, macroDefaults, myFood, myGear, myDepart])
}

// Each stage's live count while it's open, ahead of what's been saved.
function useProgressOverrides(baseStages: Stage[], stageIdx: number) {
  const [progressOverrides, setProgressOverrides] = useState<Record<number, { done: number; total: number }>>({})

  const handleProgress = useCallback((done: number, total: number) => {
    setProgressOverrides(prev => ({ ...prev, [stageIdx]: { done, total } }))
  }, [stageIdx])

  // A patch to a stage other than the open one (Depart ticking an earlier
  // stage's item) makes that stage's last reported count stale: fall back to
  // the count worked out from the saved plan.
  const dropStaleProgress = useCallback((ids: StageId[]) => {
    const stale = ids.map(id => baseStages.findIndex(s => s.id === id)).filter(i => i >= 0 && i !== stageIdx)
    setProgressOverrides(prev => {
      if (!stale.some(i => i in prev)) return prev
      return Object.fromEntries(Object.entries(prev).filter(([i]) => !stale.includes(Number(i))))
    })
  }, [baseStages, stageIdx])

  return { progressOverrides, handleProgress, dropStaleProgress }
}

/** Saves a stage patch, and drops the stale count of any stage it touches that isn't the open one. */
export function useStageChange(handleChange: (patch: Partial<PlanData>) => void, dropStaleProgress: (ids: StageId[]) => void) {
  return useCallback((patch: Partial<PlanData>) => {
    handleChange(patch)
    dropStaleProgress(stageKeys(patch))
  }, [handleChange, dropStaleProgress])
}

// Owns which stage/view is showing, the derived done/total per stage (seeded
// from saved plan data + live checkbox overrides), and stage navigation.
export function useStageProgress(baseStages: Stage[], plan: PlanData, ctx: ChecklistContext, initialStage: number | undefined) {
  const validStage = initialStage !== undefined && initialStage >= 1 && initialStage <= baseStages.length
  const [view, setView]         = useState<PlanView>(validStage ? 'stage' : 'overview')
  const [stageIdx, setStageIdx] = useState(validStage ? initialStage - 1 : 0)
  const { progressOverrides, handleProgress, dropStaleProgress } = useProgressOverrides(baseStages, stageIdx)

  const checklists = useMemo(
    () => allStageChecklists(baseStages.map(s => s.id), plan, ctx),
    [baseStages, plan, ctx]
  )
  const stages = useMemo(
    () => computeStages(baseStages, checklists, progressOverrides),
    [baseStages, checklists, progressOverrides]
  )
  const totalDone = stages.reduce((a, s) => a + s.done, 0)
  const totalAll  = stages.reduce((a, s) => a + s.total, 0)

  function jumpTo(id: string) {
    if (id === '__overview__') { setView('overview'); return }
    const i = stages.findIndex(s => s.id === id)
    if (i >= 0) { setView('stage'); setStageIdx(i) }
  }

  return { view, setView, stageIdx, setStageIdx, stages, checklists, totalDone, totalAll, handleProgress, dropStaleProgress, jumpTo }
}

// Gates "mark complete" behind a confirmation when there's no journal entry yet.
export function useCompletionGate(planId: string, doUpdate: DoUpdate, journalEntryCount: number) {
  const [confirmComplete, setConfirmComplete] = useState(false)

  const handleStatusChange = useCallback((newStatus: string) => {
    if (newStatus === 'complete' && journalEntryCount === 0) {
      setConfirmComplete(true)
      return
    }
    doUpdate({ id: planId, body: { status: newStatus } })
  }, [planId, doUpdate, journalEntryCount])

  return { confirmComplete, setConfirmComplete, handleStatusChange }
}
