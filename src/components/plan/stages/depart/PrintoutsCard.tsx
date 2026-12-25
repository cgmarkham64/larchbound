import { IconFile, ICON_SM } from '../../../icons'

// Each is built in a later step of the Depart rework (TODO.md → Stage 6).
const PRINTOUTS = [
  { name: 'Trip PDF',            detail: 'Route, days, contacts, permits' },
  { name: 'Packing list',        detail: 'Your gear, to tick off as you pack' },
  { name: 'Trip plan for home',  detail: 'For whoever raises the alarm' },
] as const

/** The PDFs to take on trail or leave behind. */
export function PrintoutsCard() {
  return (
    <section aria-label="Printouts" className="bg-surface border border-border rounded-lg p-3.5">
      <h2 className="font-mono text-label tracking-[0.16em] uppercase text-text-dim font-normal mb-1.5">Printouts</h2>
      {PRINTOUTS.map(p => (
        <div key={p.name} className="flex items-center gap-2.5 py-1.5">
          <span className="text-text-dim"><IconFile size={ICON_SM} /></span>
          <div className="min-w-0">
            <div className="text-body-sm text-text-mid">{p.name}</div>
            <div className="font-mono text-label text-text-dim">{p.detail}</div>
          </div>
          <span className="ml-auto font-mono text-label text-text-dim shrink-0">soon</span>
        </div>
      ))}
    </section>
  )
}
