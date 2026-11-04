import { Fragment } from 'react'
import type { Stage, StageId, StageState } from './types'
import { stageState, STAGE_DESCRIPTIONS } from './constants'
import { stageStatusText } from './planOverview.helpers'
import { Ring } from './Ring'
import { StageInfoTip } from './StageInfoTip'
import { IconArrowRight, ICON_LG } from '../icons'

const RING_SIZE = 36

const STATUS_TONE: Record<StageState, string> = {
  done:     'text-pine',
  blocked:  'text-red',
  progress: 'text-text-dim',
  idle:     'text-text-dim',
  soon:     'text-text-dim',
}

function PipelineStep({ stage, selected, onSelect, onOpen }: {
  stage: Stage
  selected: boolean
  onSelect: () => void
  onOpen: () => void
}) {
  const state = stageState(stage)
  return (
    // Button and ⓘ share one grid cell, so the ⓘ sits in the corner without
    // making the step a positioning context — its tooltip anchors to the pipeline.
    <div
      className={[
        'grid flex-1 min-w-0 rounded-lg border transition-colors',
        selected ? 'bg-surface border-amber-border' : 'border-transparent hover:bg-surface hover:border-border',
      ].join(' ')}
    >
      <button
        type="button"
        onClick={onSelect}
        onDoubleClick={onOpen}
        aria-pressed={selected}
        title="Double-click to open this stage"
        className="[grid-area:1/1] w-full min-w-0 flex flex-col items-center gap-2 px-1 pt-3 pb-2.5 bg-transparent border-none cursor-pointer"
      >
        <Ring done={stage.done} total={stage.total} blocked={stage.blocked} size={RING_SIZE} />
        <span className="font-heading text-body-sm font-bold text-text text-center leading-tight break-words max-w-full">{stage.label}</span>
        <span className={`font-mono text-label tabular-nums ${STATUS_TONE[state]}`}>{stageStatusText(stage)}</span>
      </button>
      <span className="[grid-area:1/1] justify-self-end self-start m-1">
        <StageInfoTip label={stage.label} description={STAGE_DESCRIPTIONS[stage.id]} />
      </span>
    </div>
  )
}

export function PlanOverviewPipeline({ stages, selectedId, onSelect, onOpen }: {
  stages: Stage[]
  selectedId: string
  onSelect: (id: StageId) => void
  onOpen: (id: StageId) => void
}) {
  return (
    // No scroll container: below md the steps wrap into a 4-column grid without arrows.
    <section aria-label="Stages" className="relative">
      <div className="grid grid-cols-4 gap-2 md:flex md:items-stretch md:gap-0">
        {stages.map((s, i) => (
          <Fragment key={s.id}>
            <PipelineStep
              stage={s}
              selected={s.id === selectedId}
              onSelect={() => onSelect(s.id)}
              onOpen={() => onOpen(s.id)}
            />
            {i < stages.length - 1 && (
              <span
                aria-hidden="true"
                className={`hidden md:flex shrink-0 w-6 self-center justify-center ${stageState(s) === 'done' ? 'text-pine' : 'text-border-mid'}`}
              >
                <IconArrowRight size={ICON_LG} />
              </span>
            )}
          </Fragment>
        ))}
      </div>
    </section>
  )
}
