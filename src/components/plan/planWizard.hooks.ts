import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MyFoodData, PlanData, PlanView, Stage } from './types'
import { computeStages } from './planWizard.helpers'
import { allStageChecklists, type ChecklistContext } from './stageChecklists'
import type { useUpdatePlan } from '../../hooks/usePlans'
import { useSaveMyFood } from '../../hooks/useMyFood'
import { useAuthStore } from '../../store/auth'
import type { Trip } from '../../types'

const AUTOSAVE_DEBOUNCE_MS = 800

export type SaveState = 'saved' | 'saving' | 'unsaved'
type DoUpdate = ReturnType<typeof useUpdatePlan>['mutateAsync']
type DoSaveFood = ReturnType<typeof useSaveMyFood>['mutateAsync']

type PendingSave = { stages: Partial<PlanData>; food: MyFoodData | undefined }

// Sends whatever is pending — each half only if it has something to save.
function sendPending(planId: string, { stages, food }: PendingSave, doUpdate: DoUpdate, doSaveFood: DoSaveFood) {
  return Promise.all([
    Object.keys(stages).length > 0 ? doUpdate({ id: planId, body: { planStages: stages } }) : null,
    food ? doSaveFood({ tripId: planId, food }) : null,
  ])
}

// Owns the debounced-save pipeline. Only the stages changed since the last
// flush are sent (the server writes each to its own path), so collaborators
// editing different stages don't overwrite each other. The caller's own food
// rides the same timer and save indicator but goes to its per-user endpoint.
export function useAutosave(planId: string, doUpdate: DoUpdate) {
  const { mutateAsync: doSaveFood } = useSaveMyFood()
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const pending   = useRef<PendingSave>({ stages: {}, food: undefined })
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(saveTimer.current), [])

  const flush = useCallback(() => {
    const sent = pending.current
    pending.current = { stages: {}, food: undefined }
    setSaveState('saving')
    sendPending(planId, sent, doUpdate, doSaveFood)
      .then(() => setSaveState('saved'))
      .catch(() => {
        // Put the failed edits back under any newer ones so the next flush retries them.
        pending.current = { stages: { ...sent.stages, ...pending.current.stages }, food: pending.current.food ?? sent.food }
        setSaveState('unsaved')
      })
  }, [planId, doUpdate, doSaveFood])

  const queue = useCallback((next: Partial<PendingSave>) => {
    pending.current = { stages: { ...pending.current.stages, ...next.stages }, food: next.food ?? pending.current.food }
    setSaveState('unsaved')
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(flush, AUTOSAVE_DEBOUNCE_MS)
  }, [flush])

  const handleChange       = useCallback((stages: Partial<PlanData>) => queue({ stages }), [queue])
  const handleMyFoodChange = useCallback((food: MyFoodData) => queue({ food }), [queue])

  return { saveState, handleChange, handleMyFoodChange }
}

export function useChecklistContext(waypoints: Trip['waypoints'], myFood: MyFoodData | null | undefined): ChecklistContext {
  const macroDefaults = useAuthStore((s) => s.user?.preferences?.macroTargets)
  return useMemo(() => ({
    resupplyWaypointIds: (waypoints ?? []).filter(w => w.type === 'resupply').map(w => w.id),
    macroDefaults,
    myFood,
  }), [waypoints, macroDefaults, myFood])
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
