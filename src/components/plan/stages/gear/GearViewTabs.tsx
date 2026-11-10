export type GearView = 'pack' | 'party'

const VIEWS: Array<{ id: GearView; label: string }> = [
  { id: 'pack', label: 'My pack' },
  { id: 'party', label: 'Party' },
]

export function GearViewTabs({ view, onView }: { view: GearView; onView: (view: GearView) => void }) {
  return (
    <div role="tablist" aria-label="Gear view" className="self-start inline-flex border border-border rounded-md p-[3px] bg-surface">
      {VIEWS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          onClick={() => onView(id)}
          className={`min-h-9 px-3.5 rounded-sm border-none font-heading font-bold text-caption tracking-[0.08em] uppercase cursor-pointer ${
            view === id ? 'bg-surface-3 text-text' : 'bg-transparent text-text-mid hover:text-text'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
