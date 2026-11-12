import { useEffect, useState } from 'react'
import { groupItemsFrom, type GroupItem } from '../../../../lib/planGear'
import { useMarkGearReviewed, useMyGear } from '../../../../hooks/useMyGear'
import type { StageBodyProps } from '../../types'
import { useReportProgress } from '../../useReportProgress'
import { gearAdjustedFrom, gearChecklistItems } from './gearChecklist.helpers'
import { useLongestDryStretch } from './useLongestDryStretch'

/**
 * The Gear stage's shared state: the caller's pack (its own cache and saves),
 * and the party's group gear and conditions tick, saved together as the
 * plan's `gear` slice — never another stage's, so nothing here can overwrite
 * a Weather edit.
 */
export function useGearStage(tripId: string, { trip, plan, onChange, onProgress }: StageBodyProps) {
  const pack = useMyGear(tripId)
  const markReviewed = useMarkGearReviewed(tripId)
  const needsReview = pack.data ? !pack.data.reviewed : false
  useEffect(() => { if (needsReview) markReviewed() }, [needsReview, markReviewed])
  const [groupItems, setGroupItemsState] = useState<GroupItem[]>(() => groupItemsFrom(plan?.gear))
  const [gearAdjusted, setGearAdjustedState] = useState(() => gearAdjustedFrom(plan))

  const setGroupItems = (next: GroupItem[]) => {
    setGroupItemsState(next)
    onChange?.({ gear: { groupItems: next, gearAdjusted } })
  }
  const toggleGearAdjusted = () => {
    const next = !gearAdjusted
    setGearAdjustedState(next)
    onChange?.({ gear: { groupItems, gearAdjusted: next } })
  }

  const bearCanNeed = plan?.food?.bearCanNeed
  const departureRisk = plan?.weather?.departureRisk
  const departureFactors = plan?.weather?.departureFactors
  const checklist = gearChecklistItems({ pack: pack.data, groupItems, bearCanNeed, departureRisk, gearAdjusted })
  useReportProgress(checklist.filter((c) => c.done).length, checklist.length, onProgress)
  const dryStretchMi = useLongestDryStretch(trip)

  return { pack, groupItems, setGroupItems, gearAdjusted, toggleGearAdjusted, bearCanNeed, departureRisk, departureFactors, checklist, dryStretchMi }
}

export type GearStageState = ReturnType<typeof useGearStage>
