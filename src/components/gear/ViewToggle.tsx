import { IconGrid, IconList } from '../icons'
import { CLOSET_VIEWS, type ClosetViewMode } from './gear.constants'

const VIEW_ICONS: Record<ClosetViewMode, React.ReactNode> = { cards: <IconGrid />, table: <IconList /> }

const OPTION_CLS = 'inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-sm text-body-sm cursor-pointer transition-colors'
const OPTION_ON = 'bg-surface-2 text-text'
const OPTION_OFF = 'text-text-mid hover:text-text'

interface Props {
  view: ClosetViewMode
  onView: (view: ClosetViewMode) => void
}

export function ViewToggle({ view, onView }: Props) {
  return (
    <div role="group" aria-label="View as" className="flex items-center gap-0.5 p-0.5 min-h-10 rounded-md border border-border bg-surface">
      {CLOSET_VIEWS.map(({ id, label }) => (
        <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)} className={`${OPTION_CLS} ${view === id ? OPTION_ON : OPTION_OFF}`}>
          {VIEW_ICONS[id]}
          {label}
        </button>
      ))}
    </div>
  )
}
