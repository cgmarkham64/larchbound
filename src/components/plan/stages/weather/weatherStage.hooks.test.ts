import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useWeatherChecklist } from './weatherStage.hooks'
import type { PlanWeatherData } from '../../types'

function weatherData(overrides: Partial<PlanWeatherData>): PlanWeatherData {
  return { historicalReviewed: false, forecastChecked: false, gearAdjusted: false, departureRisk: null, notes: '', ...overrides }
}

describe('useWeatherChecklist', () => {
  it.each(['low', 'moderate', 'high'] as const)('can be completed at %s risk, with no gear item while Gear is coming soon', (risk) => {
    const onProgress = vi.fn()
    const wd = weatherData({ historicalReviewed: true, forecastChecked: true, departureRisk: risk })
    const { result } = renderHook(() => useWeatherChecklist(wd, onProgress))

    expect(result.current.map((c) => c.text)).toEqual(['Historical climate reviewed', 'Forecast checked', 'Departure window assessed'])
    expect(onProgress).toHaveBeenLastCalledWith(3, 3)
  })
})
