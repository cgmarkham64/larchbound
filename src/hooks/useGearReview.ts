import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  approveSuggestion, editCatalogProduct, fetchSuggestions, fetchUnverified, rejectSuggestion, suggestCorrection,
  type ProductChanges,
} from '../lib/gearReview'
import { useAuthStore } from '../store/auth'

const REVIEW_KEY = ['gear-review']

export function useIsAdmin(): boolean {
  return useAuthStore((s) => s.user?.role === 'admin')
}

export function useSuggestionQueue() {
  return useQuery({ queryKey: [...REVIEW_KEY, 'suggestions'], queryFn: fetchSuggestions, enabled: useIsAdmin() })
}

export function useUnverifiedProducts() {
  return useQuery({ queryKey: [...REVIEW_KEY, 'unverified'], queryFn: fetchUnverified, enabled: useIsAdmin() })
}

/** A review changes the queue, maybe what every closet shows, and clears the admins' notices. */
function useAfterReview() {
  const qc = useQueryClient()
  return () => Promise.all(
    [REVIEW_KEY, ['gear-items'], ['gear-catalog'], ['notifications']].map((queryKey) => qc.invalidateQueries({ queryKey })),
  )
}

export function useApproveSuggestion() {
  const afterReview = useAfterReview()
  return useMutation({ mutationFn: approveSuggestion, onSuccess: afterReview })
}

export function useRejectSuggestion() {
  const afterReview = useAfterReview()
  return useMutation({ mutationFn: ({ id, note }: { id: string; note: string }) => rejectSuggestion(id, note), onSuccess: afterReview })
}

export function useEditCatalogProduct() {
  const afterReview = useAfterReview()
  return useMutation({
    mutationFn: ({ id, changes, verify }: { id: string; changes?: ProductChanges; verify?: boolean }) =>
      editCatalogProduct(id, { changes, verify }),
    onSuccess: afterReview,
  })
}

export function useSuggestCorrection() {
  const qc = useQueryClient()
  const isAdmin = useIsAdmin()
  return useMutation({
    mutationFn: ({ productId, changes, note }: { productId: string; changes: ProductChanges; note: string }) =>
      suggestCorrection(productId, changes, note),
    onSuccess: () => (isAdmin ? qc.invalidateQueries({ queryKey: REVIEW_KEY }) : undefined),
  })
}
