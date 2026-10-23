import type { PlanCriticalDate } from './types'
import { formatDateOnly } from './stages/permits/criticalDates.helpers'

const TONE_CLASSES: Record<PlanCriticalDate['tone'], string> = {
  amber: 'text-amber border-amber-border bg-amber-dim',
  sky:   'text-sky border-sky-border bg-sky-dim',
  pine:  'text-pine border-pine-border bg-pine-dim',
}

// Upcoming permit and manual critical dates as compact chips. Renders nothing
// when there are none, so a fresh plan doesn't show an empty box.
export function PlanOverviewComingUp({ dates, onJump }: { dates: PlanCriticalDate[]; onJump: (id: string) => void }) {
  if (dates.length === 0) return null

  return (
    <section aria-label="Coming up" className="flex flex-col gap-2.5">
      <div className="font-mono text-label tracking-[0.16em] uppercase text-text-dim">Coming up</div>
      <div className="flex flex-wrap gap-2.5">
        {dates.map(d => (
          <button
            key={d.id}
            type="button"
            onClick={() => onJump('permits')}
            className="inline-flex items-center gap-2 text-fine text-text-mid bg-surface border border-border rounded-full pl-1.5 pr-3 py-1 cursor-pointer hover:border-border-mid hover:text-text transition-colors"
          >
            <span className={`font-mono text-label font-bold px-2 py-0.5 rounded-full border ${TONE_CLASSES[d.tone]}`}>
              {formatDateOnly(d.dateMs)}
            </span>
            {d.label}
          </button>
        ))}
      </div>
    </section>
  )
}
