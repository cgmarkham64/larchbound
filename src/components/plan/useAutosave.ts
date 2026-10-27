import { useCallback, useEffect, useRef, useState } from 'react'
import type { MyFoodData, PlanData } from './types'
import { createSaveQueue, stageKeys, type PendingSave, type SaveState, type SendBatch } from './autosaveQueue'
import type { useUpdatePlan } from '../../hooks/usePlans'
import { useCacheMyFood, useSaveMyFood } from '../../hooks/useMyFood'

export type { SaveState } from './autosaveQueue'
type DoUpdate = ReturnType<typeof useUpdatePlan>['mutateAsync']

// Stages and food are saved independently: one failing never re-sends the other.
function useSendBatch(planId: string, doUpdate: DoUpdate): SendBatch {
  const { mutateAsync: doSaveFood } = useSaveMyFood()
  return useCallback(({ stages, food }: PendingSave) => Promise.allSettled([
    stageKeys(stages).length > 0 ? doUpdate({ id: planId, body: { planStages: stages } }) : null,
    food ? doSaveFood({ tripId: planId, food }) : null,
  ]), [planId, doUpdate, doSaveFood])
}

type SaveQueue = ReturnType<typeof createSaveQueue>

// The queue lives as long as the effect: PlanWizard is keyed by plan id, so a
// trip switch disposes it (sending what's waiting) and starts a fresh one. It
// also retries as soon as the connection is back, and warns before the tab
// closes with edits unsaved.
function useSaveQueue(send: SendBatch, onState: (state: SaveState) => void) {
  const queueRef = useRef<SaveQueue | null>(null)
  useEffect(() => {
    const saveQueue = createSaveQueue(send, onState)
    const warnIfUnsaved = (e: BeforeUnloadEvent) => { if (saveQueue.hasUnsaved()) e.preventDefault() }
    queueRef.current = saveQueue
    window.addEventListener('online', saveQueue.flush)
    window.addEventListener('beforeunload', warnIfUnsaved)
    return () => {
      window.removeEventListener('online', saveQueue.flush)
      window.removeEventListener('beforeunload', warnIfUnsaved)
      saveQueue.dispose()
    }
  }, [send, onState])
  return useCallback((next: Partial<PendingSave>) => queueRef.current?.queue(next), [])
}

// Only the stages changed since the last save are sent (the server writes each
// to its own path), so collaborators editing different stages don't overwrite
// each other. The caller's own food rides the same queue and save indicator
// but goes to its per-user endpoint.
export function useAutosave(planId: string, doUpdate: DoUpdate) {
  const cacheMyFood = useCacheMyFood()
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const queue = useSaveQueue(useSendBatch(planId, doUpdate), setSaveState)

  const handleChange = useCallback((stages: Partial<PlanData>) => queue({ stages }), [queue])
  // Cached up front, so reopening the Food stage before the save lands shows these edits.
  const handleMyFoodChange = useCallback((food: MyFoodData) => {
    cacheMyFood(planId, food)
    queue({ food })
  }, [queue, cacheMyFood, planId])

  return { saveState, handleChange, handleMyFoodChange }
}
