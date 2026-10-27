import { useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchMyFood, saveMyFood } from '../lib/planFood'
import type { MyFoodData } from '../components/plan/types'

const myFoodKey = (tripId: string | undefined) => ['myFood', tripId]

export function useMyFood(tripId: string | undefined) {
  return useQuery({
    queryKey: myFoodKey(tripId),
    queryFn: () => fetchMyFood(tripId!),
    enabled: !!tripId,
  })
}

// The cache is written when an edit is made (useCacheMyFood), not when its save
// returns — a slow older response would otherwise overwrite a newer edit.
export function useSaveMyFood() {
  return useMutation({
    mutationFn: ({ tripId, food }: { tripId: string; food: MyFoodData }) => saveMyFood(tripId, food),
  })
}

/** Puts an unsaved edit in the cache, so the Food stage and overview checklist show it straight away. */
export function useCacheMyFood() {
  const qc = useQueryClient()
  return useCallback((tripId: string, food: MyFoodData) => {
    // Drop any in-flight refetch so older server data can't land on top.
    qc.cancelQueries({ queryKey: myFoodKey(tripId) })
    qc.setQueryData(myFoodKey(tripId), food)
  }, [qc])
}
