import type { Stage, StageState } from './types'
import type { ChecklistEntry } from './stageChecklists'
import { stageState, STAGE_DESCRIPTIONS } from './constants'
import { CheckItem } from './CheckItem'
import { Pill } from './Pill'
import { IconArrowRight, ICON_SM } from '../icons'

export type SlideFrom = 'left' | 'right'

// Contents enter from the side of the newly picked stage. motion-safe skips it
// for anyone with "reduce motion" on.
const SLIDE_CLASSES: Record<SlideFrom, string> = {
  left:  'motion-safe:animate-panel-slide-in [--slide-from:-14px]',
  right: 'motion-safe:animate-panel-slide-in [--slide-from:14px]',
}

const STATE_PILL: Record<StageState, { tone: 'pine' | 'amber' | 'red' | ''; label: string }> = {
  done:     { tone: 'pine',  label: 'Done' },
  blocked:  { tone: 'red',   label: 'Waiting' },
  progress: { tone: 'amber', label: 'In progress' },
  idle:     { tone: '',      label: 'Not started' },
  soon:     { tone: '',      label: 'Coming soon' },
}

function emptyMessage(stage: Stage): string {
  if (stage.comingSoon) return "There's nothing to do here yet."
  if (stage.id === 'journal') return 'Journal opens once the trip moves to On Trail.'
  return 'This stage sets up its checklist the first time you open it.'
}

function PanelBody({ stage, items }: { stage: Stage; items: ChecklistEntry[] | null }) {
  if (stage.blocked) {
    return (
      <p className="px-5 py-4 text-body-sm text-text-mid">
        <span className="text-red font-semibold">Blocked.</span> {stage.blockedReason ?? 'Waiting on an earlier stage.'}
      </p>
    )
  }
  if (!items?.length) {
    return <p className="px-5 py-4 text-body-sm text-text-mid">{emptyMessage(stage)}</p>
  }
  return (
    <div className="px-5 py-3 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-x-6">
      {items.map(c => <CheckItem key={c.text} text={c.text} done={c.done} />)}
    </div>
  )
}

export function PlanOverviewStagePanel({ stage, items, isNextUp, slideFrom, onOpen }: {
  stage: Stage
  items: ChecklistEntry[] | null
  isNextUp: boolean
  /** Direction of the last stage change; unset on first render so nothing animates on load. */
  slideFrom?: SlideFrom
  onOpen: () => void
}) {
  const pill = STATE_PILL[stageState(stage)]

  return (
    <section aria-live="polite" className="bg-surface border border-amber-border rounded-lg overflow-hidden">
      {/* Keyed by stage so the slide replays on every switch; the panel frame itself stays put. */}
      <div key={stage.id} className={slideFrom ? SLIDE_CLASSES[slideFrom] : undefined}>
        <div className="flex justify-between items-center gap-x-6 gap-y-3 flex-wrap px-5 py-3.5 border-b border-border">
          <div className="min-w-0 flex-1 basis-80">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-label tracking-[0.16em] uppercase text-text-dim">
                {isNextUp ? 'Up next' : `Stage ${stage.n}`}
              </span>
              <Pill tone={pill.tone}>{pill.label}</Pill>
              {stage.total > 0 && (
                <span className="font-mono text-label text-text-dim tabular-nums">{stage.done} of {stage.total} done</span>
              )}
            </div>
            <h2 className="font-heading text-h2 font-extrabold text-text mt-1">{stage.label}</h2>
            <p className="text-body-sm text-text-mid mt-0.5 max-w-[70ch]">{STAGE_DESCRIPTIONS[stage.id]}</p>
          </div>
          <button
            type="button"
            onClick={onOpen}
            className="shrink-0 inline-flex items-center gap-1.5 text-caption font-semibold px-3 py-1.5 rounded bg-amber text-bg border border-amber cursor-pointer hover:bg-amber-hover transition-colors"
          >
            Open {stage.label} stage
            <IconArrowRight size={ICON_SM} />
          </button>
        </div>

        <PanelBody stage={stage} items={items} />
      </div>
    </section>
  )
}
