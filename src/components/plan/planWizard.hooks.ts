import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MyFoodData, PlanData, PlanView, Stage } from './types'
import { computeStages } from './planWizard.helpers'
import { allStageChecklists, type ChecklistContext } from './stageChecklists'
import type { useUpdatePlan } from '../../hooks/usePlans'
import type { StoredFood } from '../../lib/planFood'
import { useCacheMyFood, useSaveMyFood } from '../../hooks/useMyFood'
import { useAuthStore } from '../../store/auth'
import type { Trip } from '../../types'

const AUTOSAVE_DEBOUNCE_MS = 800

export type SaveState = 'saved' | 'saving' | 'unsaved'
type DoUpdate = ReturnType<typeof useUpdatePlan>['mutateAsync']
type DoSaveFood = ReturnType<typeof useSaveMyFood>['mutateAsync']

type PendingSave = { stages: Partial<PlanData>; food: MyFoodData | undefined }
type StageKey = keyof PlanData
// Version stamps share one map; food can't collide with a stage id.
type EditKey = StageKey | 'myFood'
type EditVersions = Partial<Record<EditKey, number>>

const emptyPending = (): PendingSave => ({ stages: {}, food: undefined })

function stageKeys(stages: Partial<PlanData>): StageKey[] {
  return Object.keys(stages).filter((k): k is StageKey => k in stages)
}

// Stages and food are saved independently: one failing never re-sends the other.
function sendPending(planId: string, { stages, food }: PendingSave, doUpdate: DoUpdate, doSaveFood: DoSaveFood) {
  return Promise.allSettled([
    stageKeys(stages).length > 0 ? doUpdate({ id: planId, body: { planStages: stages } }) : null,
    food ? doSaveFood({ tripId: planId, food }) : null,
  ])
}

// Only the edits of a failed flush that nothing newer has replaced — a newer
// edit is either still pending or already saved, and must not be overwritten.
function unsupersededEdits(sent: PendingSave, sentAt: EditVersions, latest: EditVersions, stagesFailed: boolean, foodFailed: boolean): PendingSave {
  const stages: Partial<PlanData> = {}
  if (stagesFailed) {
    for (const key of stageKeys(sent.stages)) {
      if (sentAt[key] === latest[key]) Object.assign(stages, { [key]: sent.stages[key] })
    }
  }
  const foodCurrent = foodFailed && sentAt.myFood === latest.myFood
  return { stages, food: foodCurrent ? sent.food : undefined }
}

function isPendingEmpty({ stages, food }: PendingSave) {
  return stageKeys(stages).length === 0 && !food
}

function editedKeys({ stages, food }: Partial<PendingSave>): EditKey[] {
  return [...stageKeys(stages ?? {}), ...(food ? ['myFood' as const] : [])]
}

// Stamps each edit with an increasing number, so a failed flush can tell
// whether a newer edit has since replaced the value it sent.
function useEditVersions() {
  const versions = useRef<EditVersions>({})
  const seq = useRef(0)
  return useMemo(() => ({
    stamp: (next: Partial<PendingSave>) => { for (const key of editedKeys(next)) versions.current[key] = ++seq.current },
    snapshot: (): EditVersions => ({ ...versions.current }),
  }), [])
}

type FlushResults = Awaited<ReturnType<typeof sendPending>>

// After a flush settles: failed edits go back under any newer ones so the next
// flush retries them, and the indicator only reads 'saved' with nothing left.
function settleFlush(sent: PendingSave, sentAt: EditVersions, latest: EditVersions, current: PendingSave, [stagesResult, foodResult]: FlushResults) {
  const stagesFailed = stagesResult.status === 'rejected'
  const foodFailed   = foodResult.status === 'rejected'
  const retry = unsupersededEdits(sent, sentAt, latest, stagesFailed, foodFailed)
  const pending = { stages: { ...retry.stages, ...current.stages }, food: current.food ?? retry.food }
  const state: SaveState = isPendingEmpty(pending) && !stagesFailed && !foodFailed ? 'saved' : 'unsaved'
  return { pending, state }
}

type Ref<T> = { current: T }

// Leaving the plan (or switching trip) inside the debounce window sends the
// edits now — they're already in the food cache, so dropping them would show
// unsaved data as saved.
function useFlushOnUnmount(saveTimer: Ref<ReturnType<typeof setTimeout> | undefined>, pending: Ref<PendingSave>, flush: () => void) {
  useEffect(() => () => {
    clearTimeout(saveTimer.current)
    if (!isPendingEmpty(pending.current)) flush()
  }, [saveTimer, pending, flush])
}

// Owns the debounced-save pipeline. Only the stages changed since the last
// flush are sent (the server writes each to its own path), so collaborators
// editing different stages don't overwrite each other. The caller's own food
// rides the same timer and save indicator but goes to its per-user endpoint.
export function useAutosave(planId: string, doUpdate: DoUpdate) {
  const { mutateAsync: doSaveFood } = useSaveMyFood()
  const cacheMyFood = useCacheMyFood()
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const pending   = useRef<PendingSave>(emptyPending())
  const edits     = useEditVersions()
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const flush = useCallback(() => {
    const sent = pending.current
    const sentAt = edits.snapshot()
    pending.current = emptyPending()
    setSaveState('saving')
    sendPending(planId, sent, doUpdate, doSaveFood).then((results) => {
      const settled = settleFlush(sent, sentAt, edits.snapshot(), pending.current, results)
      pending.current = settled.pending
      setSaveState(settled.state)
    })
  }, [planId, doUpdate, doSaveFood, edits])

  useFlushOnUnmount(saveTimer, pending, flush)

  const queue = useCallback((next: Partial<PendingSave>) => {
    edits.stamp(next)
    pending.current = { stages: { ...pending.current.stages, ...next.stages }, food: next.food ?? pending.current.food }
    setSaveState('unsaved')
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(flush, AUTOSAVE_DEBOUNCE_MS)
  }, [flush, edits])

  const handleChange = useCallback((stages: Partial<PlanData>) => queue({ stages }), [queue])
  // Cached up front, so reopening the Food stage before the save lands shows these edits.
  const handleMyFoodChange = useCallback((food: MyFoodData) => { cacheMyFood(planId, food); queue({ food }) }, [queue, cacheMyFood, planId])

  return { saveState, handleChange, handleMyFoodChange }
}

export function useChecklistContext(waypoints: Trip['waypoints'], myFood: StoredFood | null | undefined): ChecklistContext {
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
