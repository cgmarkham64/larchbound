import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  MIN_CATALOG_QUERY_LENGTH, createCatalogProduct, createGearItem, deleteGearItem, fetchGearItems, lookupCatalog, searchCatalog,
  updateGearItem, type GearItem, type GearItemInput, type NewProduct,
} from '../lib/gear'
import { useAuthStore } from '../store/auth'

const gearItemsKey = (sub: string | undefined) => ['gear-items', sub]

/** The caller's closet. */
export function useGearItems() {
  const sub = useAuthStore((s) => s.user?.id)
  return useQuery({ queryKey: gearItemsKey(sub), queryFn: fetchGearItems, enabled: !!sub })
}

/**
 * Applies a saved change to the cached closet, so the grid updates without a refetch.
 * With no closet loaded yet (still loading, or it failed) there's nothing to patch —
 * writing one would show a closet of just this item — so it refetches instead.
 */
function useEditClosetCache() {
  const qc = useQueryClient()
  const sub = useAuthStore((s) => s.user?.id)
  return (edit: (items: GearItem[]) => GearItem[]) => {
    const key = gearItemsKey(sub)
    const items = qc.getQueryData<GearItem[]>(key)
    if (items) qc.setQueryData(key, edit(items))
    else qc.invalidateQueries({ queryKey: key })
  }
}

const upsert = (item: GearItem) => (items: GearItem[]) =>
  items.some((i) => i._id === item._id) ? items.map((i) => (i._id === item._id ? item : i)) : [...items, item]

export function useCreateGearItem() {
  const editCache = useEditClosetCache()
  return useMutation({ mutationFn: createGearItem, onSuccess: (item) => editCache(upsert(item)) })
}

export function useUpdateGearItem() {
  const editCache = useEditClosetCache()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: GearItemInput }) => updateGearItem(id, input),
    onSuccess: (item) => editCache(upsert(item)),
  })
}

export function useDeleteGearItem() {
  const qc = useQueryClient()
  const editCache = useEditClosetCache()
  return useMutation({
    mutationFn: deleteGearItem,
    onSuccess: (_void, id) => {
      editCache((items) => items.filter((i) => i._id !== id))
      // The server takes a deleted item out of every loadout too.
      qc.invalidateQueries({ queryKey: ['loadouts'] })
    },
  })
}

/** Catalog matches for an (already debounced) query; nothing below two characters. */
export function useCatalogSearch(query: string) {
  const q = query.trim()
  return useQuery({
    queryKey: ['gear-catalog', q.toLowerCase()],
    queryFn: () => searchCatalog(q),
    enabled: q.length >= MIN_CATALOG_QUERY_LENGTH,
  })
}

export function useCatalogLookup() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: lookupCatalog,
    // The lookup spends one of the month's AI calls; refresh the quota badge.
    onSettled: () => qc.invalidateQueries({ queryKey: ['ai-usage'] }),
  })
}

export function useCreateCatalogProduct() {
  return useMutation({
    mutationFn: ({ product, allowNearDuplicates, fromAi }: { product: NewProduct; allowNearDuplicates: boolean; fromAi: boolean }) =>
      createCatalogProduct(product, { allowNearDuplicates, fromAi }),
  })
}
