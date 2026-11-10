import { useCallback, useMemo, useState } from 'react'
import type { PlanData, PlanView, Stage } from './types'
import { computeStages } from './planWizard.helpers'
import { allStageChecklists, type ChecklistContext } from './stageChecklists'
import type { useUpdatePlan } from '../../hooks/usePlans'
import type { StoredFood } from '../../lib/planFood'
import type { Pack } from '../../lib/planGear'
import { useAuthStore } from '../../store/auth'
import type { Trip } from '../../types'

type DoUpdate = ReturnType<typeof useUpdatePlan>['mutateAsync']

export function useChecklistContext(
  waypoints: Trip['waypoints'], myFood: StoredFood | null | undefined, myGear: Pack | null | undefined,
): ChecklistContext {
  const macroDefaults = useAuthStore((s) => s.user?.preferences?.macroTargets)
  return useMemo(() => ({
    resupplyWaypointIds: (waypoints ?? []).filter(w => w.type === 'resupply').map(w => w.id),
    macroDefaults,
    myFood,
    myGear,
  }), [waypoints, macroDefaults, myFood, myGear])
}

// Owns which stage/view is showing, the derived done/total per stage (seeded
// from saved plan data + live checkbox overrides), and stage navigation.
export function useStageProgress(baseStages: Stage[], plan: PlanData, ctx: ChecklistContext, initialStage: number | undefined) {
  const validStage = initialStage !== undefined && initialStage >= 1 && initialStage <= baseStages.length
  const [view, setView]         = useState<PlanView>(validStage ? 'stage' : 'overview')
  const [stageIdx, setStageIdx] = useState(validStage ? initialStage - 1 : 0)
  const [progressOverrides, setProgressOverrides] = useState<Record<number, { done: number; total: number }>>({})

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

  const handleProgress = useCallback((done: number, total: number) => {
    setProgressOverrides(prev => ({ ...prev, [stageIdx]: { done, total } }))
  }, [stageIdx])

  function jumpTo(id: string) {
    if (id === '__overview__') { setView('overview'); return }
    const i = stages.findIndex(s => s.id === id)
    if (i >= 0) { setView('stage'); setStageIdx(i) }
  }

  return { view, setView, stageIdx, setStageIdx, stages, checklists, totalDone, totalAll, handleProgress, jumpTo }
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
