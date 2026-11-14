import { useState, type ReactNode } from 'react'
import type { UnverifiedProduct } from '../../../lib/gearReview'
import { useSuggestionQueue, useUnverifiedProducts } from '../../../hooks/useGearReview'
import { MoonLoader } from '../../ui/MoonLoader'
import { ProductEditDialog } from '../ProductEditDialog'
import { SuggestionCard } from './SuggestionCard'
import { UnverifiedProductRow } from './UnverifiedProductRow'
import { REVIEW_SECTION_TITLE_CLS } from './review.constants'

interface QueueState {
  isLoading: boolean
  isError: boolean
  count: number
}

function ReviewSection({ title, hint, empty, state, children }: { title: string; hint: string; empty: string; state: QueueState; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <div>
        <h2 className={REVIEW_SECTION_TITLE_CLS}>{title} {!state.isLoading && <span className="font-mono font-normal text-text-mid">{state.count}</span>}</h2>
        <p className="text-body-sm text-text-mid">{hint}</p>
      </div>
      {state.isLoading ? <div className="flex justify-center py-8"><MoonLoader /></div>
        : state.isError ? <p role="alert" className="text-body-sm text-red">Couldn't load this list. Try refreshing.</p>
          : state.count === 0 ? <p className="text-body-sm text-text-dim py-4">{empty}</p>
            : children}
    </section>
  )
}

// Admins only: suggested corrections to approve or reject, then products nobody has verified yet.
export function ReviewView() {
  const suggestions = useSuggestionQueue()
  const unverified = useUnverifiedProducts()
  const [editing, setEditing] = useState<UnverifiedProduct | null>(null)
  const stateOf = (q: { isLoading: boolean; isError: boolean; data?: unknown[] }) => ({ isLoading: q.isLoading, isError: q.isError, count: q.data?.length ?? 0 })

  return (
    <div className="flex flex-col gap-8">
      <ReviewSection
        title="Suggested corrections"
        hint="Approving applies the change to the catalog for everyone. Each person's own weight overrides stay as they are."
        empty="No suggestions waiting."
        state={stateOf(suggestions)}
      >
        <div className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))]">
          {suggestions.data?.map((s) => <SuggestionCard key={s._id} suggestion={s} />)}
        </div>
      </ReviewSection>

      <ReviewSection
        title="Unverified products"
        hint="Added by LarchBound users and live already. Check them against the maker's specs, fix anything off, then verify."
        empty="Every catalog product is verified."
        state={stateOf(unverified)}
      >
        <ul className="border border-border rounded-xl bg-surface">
          {unverified.data?.map((p) => <UnverifiedProductRow key={p._id} product={p} onEdit={() => setEditing(p)} />)}
        </ul>
      </ReviewSection>

      {editing && <ProductEditDialog product={editing} mode="admin" onClose={() => setEditing(null)} />}
    </div>
  )
}
