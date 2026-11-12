import { WeatherForecastSunTimes } from './WeatherForecastSunTimes'
import { WeatherForecastNotInWindow } from './WeatherForecastNotInWindow'
import { WeatherForecastStrip } from './WeatherForecastStrip'
import type { UnitSystem } from '../../../../lib/units'
import type { PlanWeatherData } from '../../types'
import type { SunTimes } from './weatherStage.types'

type ForecastDay = NonNullable<PlanWeatherData['cachedForecast']>['days'][number]

type WeatherForecastWindowBodyProps = {
  inWindow: boolean
  midDaySun: SunTimes | undefined
  timeZone: string | undefined
  startDate: string
  endDate: string
  forecastLoading: boolean
  forecastError: boolean
  hasForecast: boolean
  days: ForecastDay[]
  sys: UnitSystem
}

export function WeatherForecastWindowBody({
  inWindow, midDaySun, timeZone, startDate, endDate, forecastLoading, forecastError, hasForecast,
  days, sys,
}: WeatherForecastWindowBodyProps) {
  if (!inWindow) return <WeatherForecastNotInWindow startDate={startDate} />

  return (
    <>
      {midDaySun && timeZone && <WeatherForecastSunTimes sun={midDaySun} timeZone={timeZone} />}
      {forecastLoading && <div className="font-mono text-fine text-text-dim py-6 text-center">Loading forecast…</div>}
      {forecastError   && <div className="font-mono text-fine text-red py-6 text-center">Failed to load forecast.</div>}
      {hasForecast && <WeatherForecastStrip days={days} startDate={startDate} endDate={endDate} sys={sys} />}
    </>
  )
}
