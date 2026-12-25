import { useMemo, useRef, useState } from 'react'
import type { DepartItem, PlanData, StageBodyProps, StageId } from '../../types'
import { useReportProgress } from '../../useReportProgress'
import { addItem, partyItems, personalItems, removeItem, toggleItem } from './departChecklist.helpers'
import { useMyDepart, useSaveMyDepart } from '../../../../hooks/useMyDepart'
import { useAuthStore } from '../../../../store/auth'
import { itemKey, stillOpen, type TickOverride } from './leftoverItems.helpers'
import { stageTickPatch } from './stageTicks.helpers'

const EMPTY_CHECKLISTS: NonNullable<StageBodyProps['checklists']> = {}

interface ListEdits {
  toggle: (id: string) => void
  remove: (id: string) => void
  add: (text: string) => void
}

function listEdits(items: DepartItem[], save: (items: DepartItem[]) => void, bySub?: string): ListEdits {
  return {
    toggle: (id) => save(toggleItem(items, id, bySub)),
    remove: (id) => save(removeItem(items, id)),
    add: (text) => save(addItem(items, text, crypto.randomUUID())),
  }
}

/** The party's list: `edited` stays undefined until someone first changes it, so the defaults aren't saved for them. */
function usePartyItems(plan: PlanData | undefined, mySub: string | undefined) {
  const [saved, setSaved] = useState<DepartItem[] | undefined>(() => plan?.depart?.items ? partyItems(plan) : undefined)
  const items = useMemo(() => saved ?? partyItems(undefined), [saved])
  return { items, edited: saved, ...listEdits(items, setSaved, mySub) }
}

/** The caller's own list, saved to their PlanDepart (viewers keep one too). Empty until it loads. */
function usePersonalItems(tripId: string | undefined) {
  const { data, isPending } = useMyDepart(tripId)
  const { save, failed } = useSaveMyDepart(tripId)
  const items = useMemo(() => isPending ? [] : personalItems(data), [isPending, data])
  return { items, loading: isPending, failed, ...listEdits(items, list => save({ items: list })) }
}

/**
 * Ticks an earlier stage's item from Depart. Each patch builds on the ones
 * already sent this visit, since a stage is saved whole and the plan prop only
 * catches up once a save lands.
 */
function useLeftoverTicks({ plan = {}, onChange, checklists = EMPTY_CHECKLISTS }: StageBodyProps) {
  const [overrides, setOverrides] = useState<Record<string, TickOverride>>({})
  const sent = useRef<Partial<PlanData>>({})

  const items = useMemo(
    () => stillOpen({ checklists, plan, overrides, canEdit: !!onChange }),
    [checklists, plan, overrides, onChange],
  )

  function tick(stage: StageId, text: string, done: boolean) {
    const patch = stageTickPatch(stage, text, { ...plan, ...sent.current }, done)
    if (!patch || !onChange) return
    const from = checklists[stage]?.find(c => c.text === text)?.done ?? !done
    sent.current = { ...sent.current, ...patch }
    setOverrides(prev => ({ ...prev, [itemKey(stage, text)]: { done, from } }))
    onChange(patch)
  }

  return { items, tick }
}

const doneIn = (items: DepartItem[]) => items.filter(i => i.done).length

export function useDepartChecklist(props: StageBodyProps) {
  const mySub = useAuthStore((s) => s.user?.id)
  const party = usePartyItems(props.plan, mySub)
  const personal = usePersonalItems(props.trip?._id)
  const leftovers = useLeftoverTicks(props)
  // Depart's ring counts the party's list and the caller's own: the earlier stages' items already count in theirs.
  const done = doneIn(party.items) + doneIn(personal.items)
  useReportProgress(done, party.items.length + personal.items.length, props.onProgress)
  return { party, personal, leftovers, done, mySub }
}
