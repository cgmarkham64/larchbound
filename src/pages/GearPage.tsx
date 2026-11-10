import { useState } from 'react'
import type { GearItem } from '../lib/gear'
import { useGearItems } from '../hooks/useGear'
import { useLoadouts } from '../hooks/useLoadouts'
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

const TABS = [
  { id: 'closet', label: 'Closet' },
  { id: 'loadouts', label: 'Loadouts' },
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

export function GearPage() {
  useDocumentTitle('My Gear')
  const [tab, setTab] = useState<Tab>('closet')
  const [adding, setAdding] = useState(false)
  const [openItemId, setOpenItemId] = useState<string | null>(null)
  const { data: items, isLoading, isError } = useGearItems()
  const { data: loadouts } = useLoadouts()
  const counts = loadoutCounts(loadouts ?? [])
  const tabCounts: Record<Tab, number | undefined> = { closet: items?.filter((i) => !i.retired).length, loadouts: loadouts?.length }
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

        <div role="tablist" aria-label="Gear sections" className="flex gap-6 border-b border-border">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`${TAB_CLS} ${tab === t.id ? 'border-amber text-text' : 'border-transparent text-text-mid hover:text-text'}`}
            >
              {t.label}
              {tabCounts[t.id] !== undefined && <span className="ml-1.5 font-mono font-normal text-text-mid">{tabCounts[t.id]}</span>}
            </button>
          ))}
        </div>

        {tab === 'closet' && (
          <ClosetView items={items} isLoading={isLoading} isError={isError} loadoutCounts={counts} onOpen={(item) => setOpenItemId(item._id)} onAdd={() => setAdding(true)} />
        )}
        {tab === 'loadouts' && (
          isLoading ? <div className="flex justify-center py-16"><MoonLoader /></div>
            : isError || !items ? <p role="alert" className="text-body-sm text-red">Couldn't load your gear. Try refreshing.</p>
              : <LoadoutsView closet={items} onAddGear={() => setAdding(true)} />
        )}
      </div>

      {adding && <AddGearDialog onClose={() => setAdding(false)} onAdded={() => setAdding(false)} />}
      {openItem && <GearItemDialog key={openItem._id} item={openItem} loadoutCount={counts.get(openItem._id) ?? 0} onClose={() => setOpenItemId(null)} />}
    </main>
  )
}
