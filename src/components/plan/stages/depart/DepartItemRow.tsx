import { CheckItem } from '../../CheckItem'
import { IconX, ICON_SM } from '../../../icons'
import type { DepartItem } from '../../types'

interface Props {
  item: DepartItem
  /** Who ticked it, for party items: "you" or a name. */
  tickedBy?: string | null
  onToggle?: (id: string) => void
  onRemove?: (id: string) => void
}

export function DepartItemRow({ item, tickedBy, onToggle, onRemove }: Props) {
  return (
    <div className="group flex items-center gap-2">
      <div className="flex-1 min-w-0">
        <CheckItem text={item.text} done={item.done} onToggle={onToggle && (() => onToggle(item.id))} />
      </div>
      {tickedBy && <span className="font-mono text-label text-text-dim shrink-0">✓ {tickedBy}</span>}
      {onRemove && (
        <button
          type="button"
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.text}`}
          className="p-1 text-text-dim opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red bg-transparent border-none cursor-pointer transition-opacity"
        >
          <IconX size={ICON_SM} />
        </button>
      )}
    </div>
  )
}
