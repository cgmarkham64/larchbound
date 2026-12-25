import { IconArrowRight, ICON_XS } from '../../../icons'

interface Props {
  text: string
  /** The stage's name, for the button's label. */
  label: string
  onOpen: () => void
}

/** An open item Depart can't tick (worked out from data, personal, or a stage not yet opened): it opens the stage instead. */
export function FinishInStageRow({ text, label, onOpen }: Props) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${text}: finish in ${label}`}
      className="group flex items-center gap-2.5 py-1.5 w-full min-w-0 text-left bg-transparent border-none cursor-pointer"
    >
      <span className="w-4 h-4 rounded-sm border border-dashed border-border flex items-center justify-center shrink-0 text-text-dim group-hover:text-amber group-hover:border-amber-border transition-colors">
        <IconArrowRight size={ICON_XS} />
      </span>
      <span className="text-body-sm text-text-dim group-hover:text-text-mid transition-colors">{text}</span>
    </button>
  )
}
