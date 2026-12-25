import type { DepartItem } from '../../types'
import { AddItemForm } from './AddItemForm'
import { DepartItemRow } from './DepartItemRow'

interface Props {
  title: string
  /** Who sees the list. */
  note: string
  items: DepartItem[]
  loading?: boolean
  /** Shown when a save didn't go through. */
  failed?: boolean
  tickedBy?: (item: DepartItem) => string | null
  /** All omitted when the caller can't edit this list. */
  onToggle?: (id: string) => void
  onRemove?: (id: string) => void
  onAdd?: (text: string) => void
}

function body({ items, loading, tickedBy, onToggle, onRemove }: Props) {
  if (loading) return <p className="text-body-sm text-text-dim py-1.5">Loading…</p>
  if (items.length === 0) return <p className="text-body-sm text-text-dim py-1.5">Nothing on the list.</p>
  return items.map(item => (
    <DepartItemRow key={item.id} item={item} tickedBy={tickedBy?.(item)} onToggle={onToggle} onRemove={onRemove} />
  ))
}

/** One of the "before you leave" lists: the party's, or the caller's own. */
export function ChecklistSection(props: Props) {
  const { title, note, items, failed, loading, onAdd } = props
  const done = items.filter(i => i.done).length
  return (
    <section aria-label={title} className="py-2.5 border-t border-border first:border-t-0">
      <div className="flex items-baseline gap-2">
        <h3 className="text-body-sm font-semibold text-text">{title}</h3>
        {!loading && <span className="font-mono text-label text-text-dim">{done} of {items.length}</span>}
        <span className="ml-auto font-mono text-label text-text-dim">{note}</span>
      </div>
      <div className="mt-1 pl-1">{body(props)}</div>
      {failed && <p role="alert" className="font-mono text-label text-red mt-1">Couldn't save your list. Showing what was saved.</p>}
      {onAdd && !loading && <AddItemForm onAdd={onAdd} listName={title} />}
    </section>
  )
}
