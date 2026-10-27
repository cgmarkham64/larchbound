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

export function useSaveMyFood() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ tripId, food }: { tripId: string; food: MyFoodData }) => saveMyFood(tripId, food),
    // Write straight into the cache so the overview checklist reflects the save
    // without a refetch.
    onSuccess: (food, { tripId }) => qc.setQueryData(myFoodKey(tripId), food),
  })
}
