import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { Route } from '../routes/gear'
import type { GearItem } from '../lib/gear'
import { useGearItems } from '../hooks/useGear'
import { useLoadouts } from '../hooks/useLoadouts'
import { useIsAdmin, useSuggestionQueue, useUnverifiedProducts } from '../hooks/useGearReview'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useUnitSystem } from '../hooks/useUnitSystem'
import { fmtTotalWeight } from '../lib/units'
import { IconPlus } from '../components/icons'
import { MoonLoader } from '../components/ui/MoonLoader'
import { ClosetView } from '../components/gear/ClosetView'
import { AddGearDialog } from '../components/gear/AddGearDialog'
import { GearItemDialog } from '../components/gear/GearItemDialog'
import { totalGrams } from '../components/gear/closet.helpers'
import { LoadoutsView } from '../components/gear/loadouts/LoadoutsView'
import { loadoutCounts } from '../components/gear/loadouts/loadout.helpers'
import { ReviewView } from '../components/gear/review/ReviewView'

const TABS = [
  { id: 'closet', label: 'Closet' },
  { id: 'loadouts', label: 'Loadouts' },
  { id: 'review', label: 'Review', adminOnly: true },
] as const

type Tab = (typeof TABS)[number]['id']

const TAB_CLS = 'bg-transparent border-0 border-b-2 border-solid py-2.5 px-0 font-heading font-bold text-caption tracking-[0.08em] uppercase cursor-pointer'
const STAT_LABEL_CLS = 'font-mono text-label tracking-[0.14em] uppercase text-text-dim'

function ClosetStats({ items }: { items: GearItem[] }) {
  const sys = useUnitSystem()
  const owned = items.filter((item) => !item.retired)
  return (
    <div className="flex gap-4.5 px-4 py-2 border border-border rounded-md bg-surface">
      <div><div className={STAT_LABEL_CLS}>Items</div><div className="font-mono text-body-lg">{owned.length}</div></div>
      <div><div className={STAT_LABEL_CLS}>Closet weight</div><div className="font-mono text-body-lg">{fmtTotalWeight(totalGrams(owned), sys)}</div></div>
    </div>
  )
}

/** How much is waiting in the admin's review queue, once both lists have loaded. */
function useReviewCount(): number | undefined {
  const { data: suggestions } = useSuggestionQueue()
  const { data: unverified } = useUnverifiedProducts()
  return suggestions && unverified ? suggestions.length + unverified.length : undefined
}

/** The builder needs the closet loaded first. */
function LoadoutsTab({ onAddGear }: { onAddGear: () => void }) {
  const { data: items, isLoading, isError } = useGearItems()
  if (isLoading) return <div className="flex justify-center py-16"><MoonLoader /></div>
  if (isError || !items) return <p role="alert" className="text-body-sm text-red">Couldn't load your gear. Try refreshing.</p>
  return <LoadoutsView closet={items} onAddGear={onAddGear} />
}

/** The open tab lives in the URL (?tab=), so a notice can link straight to Review. */
function useGearTab(isAdmin: boolean) {
  const requested = Route.useSearch().tab ?? 'closet'
  const navigate = useNavigate({ from: '/gear' })
  // A non-admin sent to ?tab=review (an old notice, say) gets the closet.
  const tab: Tab = requested === 'review' && !isAdmin ? 'closet' : requested
  const setTab = (next: Tab) => navigate({ search: { tab: next === 'closet' ? undefined : next } })
  return [tab, setTab] as const
}

function GearTabs({ tab, onChange, counts, isAdmin }: { tab: Tab; onChange: (tab: Tab) => void; counts: Record<Tab, number | undefined>; isAdmin: boolean }) {
  return (
    <div role="tablist" aria-label="Gear sections" className="flex gap-6 border-b border-border">
      {TABS.filter((t) => isAdmin || !('adminOnly' in t)).map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          onClick={() => onChange(t.id)}
          className={`${TAB_CLS} ${tab === t.id ? 'border-amber text-text' : 'border-transparent text-text-mid hover:text-text'}`}
        >
          {t.label}
          {counts[t.id] !== undefined && <span className="ml-1.5 font-mono font-normal text-text-mid">{counts[t.id]}</span>}
        </button>
      ))}
    </div>
  )
}

export function GearPage() {
  useDocumentTitle('My Gear')
  const isAdmin = useIsAdmin()
  const [tab, setTab] = useGearTab(isAdmin)
  const reviewCount = useReviewCount()
  const [adding, setAdding] = useState(false)
  const [openItemId, setOpenItemId] = useState<string | null>(null)
  const { data: items, isLoading, isError } = useGearItems()
  const { data: loadouts } = useLoadouts()
  const counts = loadoutCounts(loadouts ?? [])
  const tabCounts: Record<Tab, number | undefined> = { closet: items?.filter((i) => !i.retired).length, loadouts: loadouts?.length, review: reviewCount }
  // Looked up by id so the dialog shows the latest copy after a save.
  const openItem = items?.find((item) => item._id === openItemId)

  return (
    <main className="flex-1 min-w-0 overflow-y-auto bg-bg text-text">
      <div className="max-w-290 mx-auto px-10 pt-8 pb-12 flex flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-heading text-h1 font-extrabold">My Gear</h1>
            <p className="text-body text-text-mid mt-1">Everything you own, and the loadouts you build from it.</p>
          </div>
          <div className="flex gap-2.5 flex-wrap">
            {items && items.length > 0 && <ClosetStats items={items} />}
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}><IconPlus /> Add gear</button>
          </div>
        </header>

        <GearTabs tab={tab} onChange={setTab} counts={tabCounts} isAdmin={isAdmin} />

        {tab === 'closet' && (
          <ClosetView items={items} isLoading={isLoading} isError={isError} loadoutCounts={counts} onOpen={(item) => setOpenItemId(item._id)} onAdd={() => setAdding(true)} />
        )}
        {tab === 'loadouts' && <LoadoutsTab onAddGear={() => setAdding(true)} />}
        {tab === 'review' && <ReviewView />}
      </div>

      {adding && <AddGearDialog onClose={() => setAdding(false)} onAdded={() => setAdding(false)} />}
      {openItem && <GearItemDialog key={openItem._id} item={openItem} loadoutCount={counts.get(openItem._id) ?? 0} onClose={() => setOpenItemId(null)} />}
    </main>
  )
}
