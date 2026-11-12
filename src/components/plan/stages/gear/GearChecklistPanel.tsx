import { CheckItem } from '../../CheckItem'
import { ProgressBar } from '../../ProgressBar'
import { CONDITIONS_ITEM } from './gearChecklist.helpers'
import type { GearStageState } from './useGearStage'

const PERCENT_MULTIPLIER = 100

interface Props {
  checklist: GearStageState['checklist']
  /** Omitted for viewers: the conditions tick is shared by the party. */
  onToggleConditions?: () => void
}

/** The stage's checklist, top of the rail on both tabs like every other stage's "This stage" panel. */
export function GearChecklistPanel({ checklist, onToggleConditions }: Props) {
  const done = checklist.filter((c) => c.done).length
  return (
    <section className="bg-surface border border-border rounded-lg p-3.5">
      <h2 className="font-mono text-label tracking-[0.16em] uppercase text-text-dim mb-2.5 font-normal">This stage</h2>
      {checklist.map((c) => (
        <CheckItem key={c.text} text={c.text} done={c.done} onToggle={c.text === CONDITIONS_ITEM ? onToggleConditions : undefined} />
      ))}
      <div className="h-px bg-border my-3" />
      <ProgressBar value={checklist.length ? (done / checklist.length) * PERCENT_MULTIPLIER : 0} tone="amber" />
      <div className="font-mono text-label text-text-dim text-center mt-1.5">{done} of {checklist.length}</div>
    </section>
  )
}
