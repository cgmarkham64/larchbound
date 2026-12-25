import { IconCheck, ICON_SM } from '../../../icons'
import type { StageId } from '../../types'
import { MAX_SHOWN, overflowByStage, type LeftoverItem } from './leftoverItems.helpers'
import { StillOpenRow } from './StillOpenRow'

interface Props {
  items: LeftoverItem[]
  onTick: (stage: StageId, text: string, done: boolean) => void
  onJump: (id: string) => void
}

const STAGE_LINK_CLS = 'bg-transparent border-none p-0 cursor-pointer font-mono text-label text-text-mid hover:text-amber hover:underline transition-colors'

function OverflowLine({ hidden, onJump }: { hidden: LeftoverItem[]; onJump: Props['onJump'] }) {
  const stages = overflowByStage(hidden)
  return (
    <p className="font-mono text-label text-text-dim pt-1.5">
      + {hidden.length} more:{' '}
      {stages.map((s, i) => (
        <span key={s.stage}>
          {i > 0 && ' · '}
          <button type="button" onClick={() => onJump(s.stage)} aria-label={`Open ${s.label}: ${s.count} more`} className={STAGE_LINK_CLS}>
            {s.label} {s.count}
          </button>
        </span>
      ))}
    </p>
  )
}

/** What's left in Route through Gear. The stage rail has the counts; this names the items. */
export function StillOpenCard({ items, onTick, onJump }: Props) {
  if (items.length === 0) {
    return (
      <section aria-label="Still open" className="bg-surface border border-border rounded-lg p-3.5 flex items-center gap-2 text-body-sm text-pine">
        <IconCheck size={ICON_SM} /> Everything from earlier stages is done.
      </section>
    )
  }
  const shown = items.slice(0, MAX_SHOWN)
  const hidden = items.slice(MAX_SHOWN)
  return (
    <section aria-label="Still open" className="bg-surface border border-border rounded-lg p-3.5">
      <h2 className="font-mono text-label tracking-[0.16em] uppercase text-text-dim font-normal mb-1.5">Still open</h2>
      {shown.map(item => <StillOpenRow key={item.key} item={item} onTick={onTick} onJump={onJump} />)}
      {hidden.length > 0 && <OverflowLine hidden={hidden} onJump={onJump} />}
    </section>
  )
}
