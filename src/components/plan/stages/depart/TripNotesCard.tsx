import { MAX_TRIP_NOTES } from './departChecklist.helpers'

interface Props {
  notes: string
  /** Omitted for viewers. */
  onChange?: (notes: string) => void
}

/** Notes the whole party shares. Steered toward logistics: health details belong with the person, not here. */
export function TripNotesCard({ notes, onChange }: Props) {
  return (
    <section aria-label="Trip notes" className="bg-surface border border-border rounded-lg p-4">
      <div className="flex items-baseline gap-2 mb-2">
        <h2 className="font-mono text-label tracking-[0.16em] uppercase text-text-dim font-normal">Trip notes</h2>
        <span className="ml-auto font-mono text-label text-text-dim">everyone on the trip sees these</span>
      </div>
      {onChange
        ? <textarea
            value={notes}
            onChange={e => onChange(e.target.value)}
            maxLength={MAX_TRIP_NOTES}
            rows={4}
            aria-label="Trip notes"
            placeholder="Bail-out plans, meeting points, car shuttle, turnaround times…"
            className="w-full resize-y bg-surface-2 border border-border focus:border-border-mid rounded-sm px-3 py-2 text-body-sm text-text outline-none placeholder:text-text-dim"
          />
        : <p className="text-body-sm text-text-mid whitespace-pre-wrap">{notes || 'No notes yet.'}</p>}
    </section>
  )
}
