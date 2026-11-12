import type { PlanWeatherData } from '../../types'
import type { DepartureRiskKind } from '../weather/weatherStage.types'

type Factors = PlanWeatherData['departureFactors']
type Severity = 'moderate' | 'high'

const KIND_ORDER: DepartureRiskKind[] = ['cold', 'precip', 'wind']

const CONDITION_PHRASE: Record<DepartureRiskKind, Record<Severity, string>> = {
  cold:   { moderate: 'cold nights',  high: 'freezing nights' },
  precip: { moderate: 'likely rain',  high: 'near-certain rain' },
  wind:   { moderate: 'strong wind',  high: 'dangerous wind' },
}

// Factors saved before they recorded a kind can't say which conditions they were.
const UNKNOWN_CONDITIONS = 'the forecast'

/** Each flagged kind of condition once, at its worst severity across the trip's days, in a fixed order. */
export function flaggedConditions(factors: Factors): string[] {
  const worst = new Map<DepartureRiskKind, Severity>()
  for (const f of factors ?? []) {
    if (!f.kind) continue
    if (f.severity === 'high' || !worst.has(f.kind)) worst.set(f.kind, f.severity)
  }
  return KIND_ORDER.flatMap((kind) => {
    const severity = worst.get(kind)
    return severity ? [CONDITION_PHRASE[kind][severity]] : []
  })
}

/** "a", "a and b", "a, b and c". */
export function joinConditions(phrases: string[]): string {
  if (phrases.length <= 1) return phrases[0] ?? UNKNOWN_CONDITIONS
  return `${phrases.slice(0, -1).join(', ')} and ${phrases[phrases.length - 1]}`
}

export interface ConditionsCopy {
  headline: string
  detail: string
}

export function conditionsCopy(risk: 'moderate' | 'high', factors: Factors, adjusted: boolean): ConditionsCopy {
  const conditions = joinConditions(flaggedConditions(factors))
  if (adjusted) return { headline: `Gear adjusted for ${conditions}.`, detail: '' }
  if (risk === 'high') {
    return { headline: 'Weather says to delay your start.', detail: `If you go anyway, pack for ${conditions}.` }
  }
  if (conditions === UNKNOWN_CONDITIONS) {
    return { headline: 'Weather flags rough conditions on your dates.', detail: 'Check your pack against the forecast.' }
  }
  return { headline: `Weather flags ${conditions} on your dates.`, detail: 'Make sure your pack is ready.' }
}
