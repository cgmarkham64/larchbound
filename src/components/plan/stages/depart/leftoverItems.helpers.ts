import type { PlanData, StageId } from '../../types'
import type { StageChecklists } from '../../stageChecklists'
import { STAGES } from '../../constants'
import { stageTickPatch } from './stageTicks.helpers'

/** The stages whose checklists Depart rounds up. */
export const EARLIER_STAGES: readonly StageId[] = ['route', 'weather', 'permits', 'food', 'gear']

/** How many open items the card lists before summing up the rest by stage. */
export const MAX_SHOWN = 6

export interface LeftoverItem {
  key: string
  stage: StageId
  /** The stage's name, for its tag. */
  label: string
  text: string
  done: boolean
  /** Depart can tick this one itself; otherwise it links to the stage. */
  tickable: boolean
}

export interface Overflow {
  stage: StageId
  label: string
  count: number
}

/** A tick made in Depart, shown until the saved plan changes underneath it (the save landed, or someone else edited). */
export interface TickOverride {
  done: boolean
  /** The saved value when the tick was made. */
  from: boolean
}

export interface LeftoverContext {
  checklists: StageChecklists
  plan: PlanData
  overrides: Record<string, TickOverride>
  canEdit: boolean
}

export const itemKey = (stage: StageId, text: string) => `${stage}|${text}`

function stageLabel(stage: StageId) {
  return STAGES.find(s => s.id === stage)?.label ?? stage
}

function shownDone(key: string, savedDone: boolean, overrides: Record<string, TickOverride>) {
  const o = overrides[key]
  return o && o.from === savedDone ? o.done : savedDone
}

function stageItems(stage: StageId, ctx: LeftoverContext): LeftoverItem[] {
  return (ctx.checklists[stage] ?? []).map(c => {
    const key = itemKey(stage, c.text)
    const done = shownDone(key, c.done, ctx.overrides)
    const tickable = ctx.canEdit && stageTickPatch(stage, c.text, ctx.plan, !done) !== null
    return { key, stage, label: stageLabel(stage), text: c.text, done, tickable }
  })
}

/**
 * The earlier stages' open items: ones Depart can tick first (quick wins),
 * then ones finished in their stage, each group in stage order. Items ticked
 * here this visit stay listed, so a mis-click can be undone.
 */
export function stillOpen(ctx: LeftoverContext): LeftoverItem[] {
  const items = EARLIER_STAGES.flatMap(stage => stageItems(stage, ctx))
    .filter(i => !i.done || i.key in ctx.overrides)
  return [...items.filter(i => i.tickable), ...items.filter(i => !i.tickable)]
}

/** The items past the cap, counted per stage in stage order. */
export function overflowByStage(hidden: LeftoverItem[]): Overflow[] {
  return EARLIER_STAGES.flatMap(stage => {
    const count = hidden.filter(i => i.stage === stage).length
    return count ? [{ stage, label: stageLabel(stage), count }] : []
  })
}
