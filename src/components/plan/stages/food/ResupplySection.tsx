import { Fragment } from 'react'
import { SegmentStrip } from './SegmentStrip'
import { AddResupplyStopButton } from './AddResupplyStopButton'
import { ResupplyOptionalCard } from './ResupplyOptionalCard'
import { ResupplyStopCard, type OrderedStop } from './ResupplyStopCard'
import type { Waypoint } from '../../../../types'
import type { ResupplyStop } from '../../types'
import type { MealRow } from './foodStage.types'

type ResupplySectionProps = {
  waypoints: Waypoint[]
  stops: ResupplyStop[]
  meals: MealRow[]
  tripTitle: string
  onStopsChange: (stops: ResupplyStop[]) => void
  /** Removes the waypoint from the shared route; omitted for viewers. */
  onRemoveWaypoint?: (waypointId: string) => void
  /** Omitted for viewers — stops are waypoints on the shared route. */
  onAddStop?: () => void
}

function getStopData(stops: ResupplyStop[], waypointId: string): ResupplyStop {
  return stops.find(s => s.id === waypointId) ?? {
    id: waypointId, name: '', resupplyDay: '', shipBy: '', daysInBox: '', holdAddress: '', status: 'unconfirmed',
  }
}

function orderStops(waypoints: Waypoint[], stops: ResupplyStop[]): OrderedStop[] {
  return waypoints
    .map(wp => ({ wp, stop: getStopData(stops, wp.id), day: parseInt(getStopData(stops, wp.id).resupplyDay) || 0 }))
    .sort((a, b) => {
      if (a.day > 0 && b.day > 0) return a.day - b.day
      if (a.day > 0) return -1
      if (b.day > 0) return 1
      return 0
    })
}

function boxRange(item: OrderedStop, nextItem: OrderedStop | undefined, totalDays: number): { from: number | null; to: number | null } {
  const from = item.day > 0 ? item.day + 1 : null
  const to = nextItem ? (nextItem.day > 0 ? nextItem.day : null) : (totalDays > 0 ? totalDays : null)
  return { from, to }
}

export function ResupplySection({ waypoints, stops, meals, tripTitle, onStopsChange, onRemoveWaypoint, onAddStop }: ResupplySectionProps) {
  function updateStop(waypointId: string, patch: Partial<ResupplyStop>) {
    const existing = stops.find(s => s.id === waypointId)
    if (existing) {
      onStopsChange(stops.map(s => s.id === waypointId ? { ...s, ...patch } : s))
    } else {
      onStopsChange([...stops, { ...getStopData(stops, waypointId), ...patch }])
    }
  }

  function removeStop(waypointId: string) {
    onStopsChange(stops.filter(s => s.id !== waypointId))
    onRemoveWaypoint?.(waypointId)
  }

  const totalDays     = meals.length
  if (waypoints.length === 0) return <ResupplyOptionalCard tripDays={totalDays} onAddStop={onAddStop} />

  const stopsOrdered  = orderStops(waypoints, stops)
  const firstValidDay = stopsOrdered.find(s => s.day > 0)?.day ?? 0
  const showTimeline  = firstValidDay > 0 && totalDays > 0

  return (
    <div className="flex flex-col gap-3">
      {showTimeline && <SegmentStrip label="Carry in" fromDay={1} toDay={firstValidDay} meals={meals} />}

      {stopsOrdered.map((item, i) => {
        const { from: boxFromDay, to: boxToDay } = boxRange(item, stopsOrdered[i + 1], totalDays)
        const showBox = showTimeline && boxFromDay !== null && boxToDay !== null && boxFromDay <= boxToDay

        return (
          <Fragment key={item.wp.id}>
            <ResupplyStopCard
              item={item} boxLabel={`Box ${i + 1}`} boxFromDay={boxFromDay} boxToDay={boxToDay} meals={meals} tripTitle={tripTitle}
              onUpdate={updateStop} onRemove={onRemoveWaypoint ? removeStop : undefined}
            />
            {showBox && <SegmentStrip label={`Box ${i + 1}`} fromDay={boxFromDay!} toDay={boxToDay!} meals={meals} />}
          </Fragment>
        )
      })}

      {onAddStop && <AddResupplyStopButton onClick={onAddStop} />}
    </div>
  )
}
