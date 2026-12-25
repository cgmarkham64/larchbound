import type { PlanWeatherData } from '../../types'

export const HISTORICAL_ITEM = 'Historical climate reviewed'
export const FORECAST_ITEM = 'Forecast checked'

/** The Weather stage's checklist — shown in the stage and counted by the overview. */
export function weatherChecklistItems(w: PlanWeatherData | undefined): Array<{ text: string; done: boolean }> {
  return [
    { text: HISTORICAL_ITEM,               done: w?.historicalReviewed ?? false },
    { text: FORECAST_ITEM,                 done: w?.forecastChecked ?? false },
    { text: 'Departure window assessed',   done: (w?.departureRisk ?? null) !== null },
  ]
}
