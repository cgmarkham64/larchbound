import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  approveSuggestion, checkCatalogProduct, editCatalogProduct, fetchCatalog, fetchNeedsReviewCount, fetchSuggestions, rejectSuggestion, suggestCorrection,
  type GearSuggestion, type ProductChanges, type ProductStatus,
} from '../lib/gearReview'
import { useAuthStore } from '../store/auth'

const REVIEW_KEY = ['gear-review']

export function useIsAdmin(): boolean {
  return useAuthStore((s) => s.user?.role === 'admin')
}

export function useSuggestionQueue() {
  return useQuery({ queryKey: [...REVIEW_KEY, 'suggestions'], queryFn: fetchSuggestions, enabled: useIsAdmin() })
}

/** The whole catalog, for the admin Catalog tab. Under the review key, so every review refreshes it. */
export function useAdminCatalog() {
  return useQuery({ queryKey: [...REVIEW_KEY, 'catalog'], queryFn: fetchCatalog, enabled: useIsAdmin() })
}

/** Pending suggestions grouped by the product they'd change. */
export function usePendingSuggestions(): Map<string, GearSuggestion[]> {
  const { data = [] } = useSuggestionQueue()
  const byProduct = new Map<string, GearSuggestion[]>()
  for (const s of data) byProduct.set(s.productId, [...(byProduct.get(s.productId) ?? []), s])
  return byProduct
}

/** Products that are unverified or have a suggestion waiting — the Catalog tab's count, from the server. */
export function useNeedsReviewCount(): number | undefined {
  return useQuery({ queryKey: [...REVIEW_KEY, 'count'], queryFn: fetchNeedsReviewCount, enabled: useIsAdmin() }).data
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
    mutationFn: ({ id, changes, status }: { id: string; changes?: ProductChanges; status?: ProductStatus }) =>
      editCatalogProduct(id, { changes, status }),
    onSuccess: afterReview,
  })
}

/** An AI check of one product; its result is saved on the product, so the catalog reloads. */
export function useCheckCatalogProduct() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: checkCatalogProduct, onSuccess: () => qc.invalidateQueries({ queryKey: REVIEW_KEY }) })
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
