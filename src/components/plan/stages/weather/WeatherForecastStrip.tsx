import { useLayoutEffect } from 'react'
import { IconChevronLeft, IconChevronRight } from '../../../icons'
import { useScrollEdges } from '../../../../hooks/useScrollEdges'
import { WeatherForecastDayCard } from './WeatherForecastDayCard'
import { WeatherForecastEndCard } from './WeatherForecastEndCard'
import type { UnitSystem } from '../../../../lib/units'
import type { PlanWeatherData } from '../../types'

const NAV_ICON_SIZE = 13

type ForecastDay = NonNullable<PlanWeatherData['cachedForecast']>['days'][number]

type WeatherForecastStripProps = {
  days: ForecastDay[]
  startDate: string
  endDate: string
  sys: UnitSystem
}

function EdgeArrow({ side, visible, onClick }: { side: 'back' | 'forward'; visible: boolean; onClick: () => void }) {
  const back = side === 'back'
  return (
    <div
      className={`absolute inset-y-0 w-10 flex items-center pointer-events-none transition-opacity ${visible ? 'opacity-100' : 'opacity-0'} ${back ? 'left-0 justify-start pl-1 bg-linear-to-r' : 'right-0 justify-end pr-1 bg-linear-to-l'} from-surface to-transparent`}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={!visible}
        aria-label={back ? 'Earlier days' : 'Later days'}
        className="pointer-events-auto p-1 rounded-full bg-surface-2 border border-border text-text-dim hover:text-text hover:border-border-mid cursor-pointer disabled:pointer-events-none"
      >
        {back ? <IconChevronLeft size={NAV_ICON_SIZE} /> : <IconChevronRight size={NAV_ICON_SIZE} />}
      </button>
    </div>
  )
}

/** The whole forecast in one scrolling row, opened on the trip's first day; ends with a note when the trip outlasts it. */
export function WeatherForecastStrip({ days, startDate, endDate, sys }: WeatherForecastStripProps) {
  const { ref, update, canScrollBack, canScrollForward } = useScrollEdges<HTMLDivElement>()
  const firstTripDate = days.find((d) => d.date >= startDate)?.date
  const lastDate = days[days.length - 1]?.date

  // Open on the trip's first day, at the same spot the snap points land.
  useLayoutEffect(() => {
    const el = ref.current
    const tripCard = firstTripDate ? el?.querySelector(`[data-date="${firstTripDate}"]`) : null
    if (el && tripCard instanceof HTMLElement) {
      el.scrollLeft = tripCard.offsetLeft - parseFloat(getComputedStyle(el).scrollPaddingLeft)
    }
    update()
  }, [ref, update, firstTripDate])

  const scrollByView = (direction: 1 | -1) => {
    const el = ref.current
    el?.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="relative">
      <div
        ref={ref}
        role="region"
        aria-label="Daily forecast"
        tabIndex={0}
        // scroll-pl-10 matches EdgeArrow's w-10, so a snapped card starts clear of the back arrow.
        className="relative isolate flex gap-2 p-3 overflow-x-auto snap-x snap-mandatory scroll-pl-10"
      >
        {days.map((d) => (
          <WeatherForecastDayCard key={d.date} day={d} inTrip={d.date >= startDate && d.date <= endDate} sys={sys} />
        ))}
        {lastDate && endDate > lastDate && <WeatherForecastEndCard lastDate={lastDate} />}
      </div>
      <EdgeArrow side="back" visible={canScrollBack} onClick={() => scrollByView(-1)} />
      <EdgeArrow side="forward" visible={canScrollForward} onClick={() => scrollByView(1)} />
    </div>
  )
}
