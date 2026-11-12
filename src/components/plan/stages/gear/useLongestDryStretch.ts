import { useMemo } from 'react'
import type { Trip } from '../../../../types'
import { useDetectedWater } from '../route/routeStage.hooks'
import { longestDryStretchMi } from './waterCarry.helpers'

/**
 * The longest stretch of the planned route without water, from the same water
 * sources the Route stage shows (cached once it has looked them up). Null while
 * they load, if detection failed, or without a planned route.
 */
export function useLongestDryStretch(trip: Trip | undefined): number | null {
  const { visibleWater, displayLoading, displayError } = useDetectedWater(trip)
  const ready = !displayLoading && !displayError
  return useMemo(() => (ready ? longestDryStretchMi(trip, visibleWater) : null), [ready, trip, visibleWater])
}
