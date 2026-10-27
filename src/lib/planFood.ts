import { api } from './api'
import type { MyFoodData } from '../components/plan/types'

// The server stores food as an opaque per-user blob; it's only ever written by
// this client, so the shape is trusted the same way planStages is.
interface MyFoodResponse { food: MyFoodData | null }

export async function fetchMyFood(tripId: string): Promise<MyFoodData | null> {
  const { data } = await api.get<MyFoodResponse>(`/api/trips/${tripId}/food`)
  return data.food
}

export async function saveMyFood(tripId: string, food: MyFoodData): Promise<MyFoodData | null> {
  const { data } = await api.put<MyFoodResponse>(`/api/trips/${tripId}/food`, { food })
  return data.food
}
