import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Route } from '../../../routes/gear'
import { ADMIN_CATALOG_LIMIT, type CatalogProduct, type GearSuggestion } from '../../../lib/gearReview'
import { useAdminCatalog, usePendingSuggestions } from '../../../hooks/useGearReview'
import { MoonLoader } from '../../ui/MoonLoader'
import { SaveErrorAlert } from '../SaveErrorAlert'
import { SortableHeader } from '../SortableHeader'
import { CatalogProductDialog } from './CatalogProductDialog'
import { CatalogTableRow } from './CatalogTableRow'
import { CatalogToolbar } from './CatalogToolbar'
import {
  ALL, CATALOG_COLUMNS, CATALOG_COLUMN_META, DEFAULT_CATALOG_SORT, catalogComparator, filterCatalog, nextCatalogSort,
  type CatalogFilter, type StatusFilter,
} from './catalogTable.helpers'

interface TableProps {
  products: CatalogProduct[]
  suggestions: Map<string, GearSuggestion[]>
  onOpen: (product: CatalogProduct) => void
  onError: (message: string) => void
}

function CatalogTable({ products, suggestions, onOpen, onError }: TableProps) {
  const [sort, setSort] = useState(DEFAULT_CATALOG_SORT)
  const sorted = [...products].sort(catalogComparator(sort))
  return (
    <div className="overflow-x-auto border border-surface-2 rounded-xl bg-surface/50">
      <table className="w-full min-w-3xl table-fixed border-collapse text-left text-body-sm">
        <thead>
          <tr>
            {CATALOG_COLUMNS.map((column) => (
              <SortableHeader key={column} column={column} meta={CATALOG_COLUMN_META[column]} sort={sort} onSort={(c) => setSort(nextCatalogSort(sort, c))} />
            ))}
            <th scope="col" className="w-28"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <CatalogTableRow key={p._id} product={p} suggestionCount={suggestions.get(p._id)?.length ?? 0} onOpen={onOpen} onError={onError} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The status filter and the open product live in the URL, so the bell can link straight to either. */
function useCatalogSearch() {
  const search = Route.useSearch()
  const status: StatusFilter = search.status ?? ALL
  const navigate = useNavigate({ from: '/gear' })
  const setStatus = (next: StatusFilter) => navigate({ search: (prev) => ({ ...prev, status: next === ALL ? undefined : next }) })
  const setOpenId = (id: string | undefined) => navigate({ search: (prev) => ({ ...prev, product: id }) })
  return { status, setStatus, openId: search.product, setOpenId }
}

// Admins only: every product in the shared catalog — filter to what needs review, then approve, edit or verify.
export function CatalogView() {
  const { data: products, isLoading, isError } = useAdminCatalog()
  const suggestions = usePendingSuggestions()
  const { status, setStatus, openId, setOpenId } = useCatalogSearch()
  const [local, setLocal] = useState<Omit<CatalogFilter, 'status'>>({ query: '', category: ALL })
  const [error, setError] = useState<string | null>(null)

  if (isLoading) return <div className="flex justify-center py-16"><MoonLoader /></div>
  if (isError || !products) return <p role="alert" className="text-body-sm text-red">Couldn't load the catalog. Try refreshing.</p>
  const filter: CatalogFilter = { ...local, status }
  const shown = filterCatalog(products, filter, suggestions)
  const open = products.find((p) => p._id === openId)

  return (
    <div className="flex flex-col gap-4">
      <CatalogToolbar filter={filter} onChange={({ status: next, ...rest }) => { setLocal(rest); if (next !== status) setStatus(next) }} />
      <p className="font-mono text-label tracking-[0.08em] text-text-dim">
        {shown.length === products.length ? `${products.length} products` : `${shown.length} of ${products.length} products`}
        {products.length >= ADMIN_CATALOG_LIMIT && ` — only the first ${ADMIN_CATALOG_LIMIT} (A→Z by brand) are loaded`}
      </p>
      <SaveErrorAlert error={error} />
      {shown.length === 0
        ? <p className="text-body-sm text-text-dim py-6">{products.length === 0 ? 'The catalog is empty.' : 'Nothing matches those filters.'}</p>
        : <CatalogTable products={shown} suggestions={suggestions} onOpen={(p) => setOpenId(p._id)} onError={setError} />}
      {open && <CatalogProductDialog key={open._id} product={open} suggestions={suggestions.get(open._id) ?? []} onClose={() => setOpenId(undefined)} />}
    </div>
  )
}
