import type { PlanWeatherData } from '../../types'

/** The Weather stage's checklist — shown in the stage and counted by the overview. */
export function weatherChecklistItems(w: PlanWeatherData | undefined): Array<{ text: string; done: boolean }> {
  return [
    { text: 'Historical climate reviewed', done: w?.historicalReviewed ?? false },
    { text: 'Forecast checked',            done: w?.forecastChecked ?? false },
    { text: 'Departure window assessed',   done: (w?.departureRisk ?? null) !== null },
  ]
}
