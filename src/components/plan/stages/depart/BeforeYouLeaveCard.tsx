import type { DepartItem } from '../../types'
import { ChecklistSection } from './ChecklistSection'

interface ListProps {
  items: DepartItem[]
  toggle: (id: string) => void
  remove: (id: string) => void
  add: (text: string) => void
}

interface Props {
  party: ListProps
  personal: ListProps & { loading: boolean; failed: boolean }
  /** Viewers can tick only their own list. */
  canEditParty: boolean
  tickedBy: (item: DepartItem) => string | null
}

/** The last things before the trailhead that no other stage covers: jobs for the party, and each person's own. */
// The stage rail shows Depart's overall count, so the card only counts each list.
export function BeforeYouLeaveCard({ party, personal, canEditParty, tickedBy }: Props) {
  return (
    <section className="bg-surface border border-border rounded-lg p-4" aria-label="Before you leave">
      <h2 className="font-mono text-label tracking-[0.16em] uppercase text-text-dim font-normal">Before you leave</h2>
      <div className="mt-1">
        <ChecklistSection
          title="For the party"
          note="everyone on the trip sees these"
          items={party.items}
          tickedBy={tickedBy}
          onToggle={canEditParty ? party.toggle : undefined}
          onRemove={canEditParty ? party.remove : undefined}
          onAdd={canEditParty ? party.add : undefined}
        />
        <ChecklistSection
          title="For you"
          note="only you see these"
          items={personal.items}
          loading={personal.loading}
          failed={personal.failed}
          onToggle={personal.toggle}
          onRemove={personal.remove}
          onAdd={personal.add}
        />
      </div>
    </section>
  )
}
