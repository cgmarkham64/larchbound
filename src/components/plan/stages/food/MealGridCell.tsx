import { rowKcalAndOz, slotPreview } from './foodStage.helpers'
import type { MealItem } from '../../types'

export function MealGridCell({ items }: { items: MealItem[] }) {
  if (items.length === 0) {
    return <span className="text-fine text-text-dim py-2.5">—</span>
  }

  const { lines, overflow } = slotPreview(items)
  const { kcal } = rowKcalAndOz(items)

  return (
    <div className="min-w-0 py-2.5 flex flex-col gap-0.5">
      {lines.map((line, i) => (
        <span key={i} className="flex min-w-0 text-fine leading-snug text-text">
          <span className="truncate">{line.name}</span>
          {line.qty > 1 && <span className="shrink-0 pl-1 text-text-mid">×{line.qty}</span>}
        </span>
      ))}
      {overflow > 0 && (
        <span className="font-mono text-label text-text-dim">+{overflow} more</span>
      )}
      {kcal > 0 && (
        <span className="font-mono text-label text-text-dim mt-0.5">{kcal.toLocaleString()} kcal</span>
      )}
    </div>
  )
}
