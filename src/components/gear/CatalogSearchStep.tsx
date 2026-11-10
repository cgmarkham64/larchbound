import { MIN_CATALOG_QUERY_LENGTH, type GearProduct } from '../../lib/gear'
import { useCatalogSearch } from '../../hooks/useGear'
import { useDebounce } from '../../hooks/useDebounce'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { AiQuotaBadge } from '../plan/AiQuotaBadge'
import { IconSearch, IconSparkle } from '../icons'

const SEARCH_DEBOUNCE_MS = 250

interface Props {
  query: string
  onQuery: (value: string) => void
  onPick: (product: GearProduct) => void
  onLookUp: () => void
  lookupPending: boolean
  onManual: () => void
  onHomemade: () => void
}

/** A product's sizes, or its single weight. */
function productSummary(product: GearProduct, weightOf: (g: number | null) => string): string {
  const sizes = product.variants.map((v) => v.label).join(', ')
  return [product.brand, sizes || weightOf(product.weightGrams)].filter(Boolean).join(' · ')
}

function SearchResult({ product, onPick }: { product: GearProduct; onPick: (p: GearProduct) => void }) {
  const sys = useUnitSystem()
  const verified = product.status === 'verified'
  return (
    <li className="flex items-center gap-3.5 px-3.5 py-3 border-t border-border first:border-t-0 bg-surface">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-body">{product.name}</span>
          <span className={`font-mono text-label tracking-[0.08em] uppercase ${verified ? 'text-pine' : 'text-text-mid'}`}>
            {verified ? 'Verified' : 'Unverified'}
          </span>
        </div>
        <div className="text-fine text-text-mid">{productSummary(product, (g) => (g == null ? '' : fmtItemWeight(g, sys)))}</div>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => onPick(product)}>This one</button>
    </li>
  )
}

export function CatalogSearchStep({ query, onQuery, onPick, onLookUp, lookupPending, onManual, onHomemade }: Props) {
  const debounced = useDebounce(query, SEARCH_DEBOUNCE_MS)
  const { data: results = [], isFetching } = useCatalogSearch(debounced)
  const hasQuery = query.trim().length >= MIN_CATALOG_QUERY_LENGTH

  return (
    <div className="flex flex-col gap-4.5">
      <label className="flex flex-col gap-1.5 text-body-sm text-text-mid">
        Search the LarchBound catalog
        <span className="flex items-center gap-2.5 min-h-12 px-3.5 border border-border focus-within:border-amber rounded-md bg-bg text-amber">
          <IconSearch />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Brand or model, e.g. exos 58"
            className="flex-1 min-w-0 bg-transparent border-none outline-none text-text text-body-lg"
          />
        </span>
      </label>

      {hasQuery && results.length > 0 && (
        <div>
          <div className="font-mono text-label tracking-[0.14em] uppercase text-text-dim mb-2">In the catalog</div>
          <ul className="border border-border rounded-md overflow-hidden list-none m-0 p-0">
            {results.map((product) => <SearchResult key={product._id} product={product} onPick={onPick} />)}
          </ul>
        </div>
      )}
      {hasQuery && results.length === 0 && !isFetching && debounced === query && (
        <p className="text-body-sm text-text-mid">Nothing in the catalog matches yet.</p>
      )}

      {hasQuery && (
        <div className="flex gap-3.5 items-start flex-wrap p-4 rounded-md border border-amber-border bg-amber-dim">
          <span className="w-9 h-9 flex-none rounded-md border border-amber-border text-amber flex items-center justify-center"><IconSparkle /></span>
          <div className="flex-[1_1_260px] min-w-0">
            <div className="font-semibold text-body">Not here? Look up “{query.trim()}”</div>
            <p className="text-body-sm text-text-mid">We'll fill in the brand, sizes and weights from the manufacturer. You check them before anything's saved.</p>
            <AiQuotaBadge className="inline-block mt-1.5" />
          </div>
          <button type="button" className="btn btn-primary" onClick={onLookUp} disabled={lookupPending}>
            {lookupPending ? 'Looking…' : 'Look it up'}
          </button>
        </div>
      )}

      <div className="flex gap-4.5 flex-wrap text-body-sm">
        <button type="button" className="btn-text text-amber hover:text-amber-hover" onClick={onManual}>Enter the details myself</button>
        <button type="button" className="btn-text text-amber hover:text-amber-hover" onClick={onHomemade}>It's homemade (stays private)</button>
      </div>
    </div>
  )
}
