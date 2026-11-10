import { useEffect, useRef, useState } from 'react'
import { groupItemsFrom, type GroupItem } from '../../../../lib/planGear'
import { useMyGear } from '../../../../hooks/useMyGear'
import type { StageBodyProps } from '../../types'
import { gearChecklistItems } from './gearChecklist.helpers'

/** Reports done/total to the wizard whenever they change, like every other stage. */
function useReportProgress(items: Array<{ done: boolean }>, onProgress: StageBodyProps['onProgress']) {
  const done = items.filter((c) => c.done).length
  const total = items.length
  const onProgressRef = useRef(onProgress)
  useEffect(() => { onProgressRef.current = onProgress })
  useEffect(() => { onProgressRef.current?.(done, total) }, [done, total])
}

/**
 * The Gear stage's shared state: the caller's pack (its own cache and saves),
 * the party's group gear and the conditions tick (both saved with the plan).
 */
export function useGearStage(tripId: string, { plan, onChange, onProgress }: StageBodyProps) {
  const pack = useMyGear(tripId)
  const [groupItems, setGroupItemsState] = useState<GroupItem[]>(() => groupItemsFrom(plan?.gear))
  const [gearAdjusted, setGearAdjustedState] = useState(plan?.weather?.gearAdjusted ?? false)

  const setGroupItems = (next: GroupItem[]) => {
    setGroupItemsState(next)
    onChange?.({ gear: { groupItems: next } })
  }
  // Weather owns the flag (its departure risk asks for it); it's ticked here, where the gear is.
  const toggleGearAdjusted = () => {
    const next = !gearAdjusted
    setGearAdjustedState(next)
    if (plan?.weather) onChange?.({ weather: { ...plan.weather, gearAdjusted: next } })
  }

  const bearCanNeed = plan?.food?.bearCanNeed
  const departureRisk = plan?.weather?.departureRisk
  const checklist = gearChecklistItems({ pack: pack.data, groupItems, bearCanNeed, departureRisk, gearAdjusted })
  useReportProgress(checklist, onProgress)

  return { pack, groupItems, setGroupItems, gearAdjusted, toggleGearAdjusted, bearCanNeed, departureRisk, checklist }
}

export type GearStageState = ReturnType<typeof useGearStage>
