import { IconPlus, ICON_XS } from '../../../icons'

export function AddResupplyStopButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 font-heading text-caption font-bold tracking-[0.08em] uppercase px-3 py-2 rounded border border-border text-text-mid bg-transparent hover:border-border-mid transition-colors cursor-pointer self-start"
    >
      <IconPlus size={ICON_XS} /> Add resupply stop
    </button>
  )
}
