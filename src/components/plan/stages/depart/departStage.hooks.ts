import { useState, useRef, useEffect } from 'react'
import type { PlanDepartData, StageBodyProps } from '../../types'
import { useDepartChecklist } from './useDepartChecklist'
import { useTripContacts } from './useTripContacts'

// Saves the shared Depart stage — party list and notes — whenever either changes (not on mount).
function usePersistDepart(onChange: StageBodyProps['onChange'], depart: PlanDepartData) {
  const isMounted = useRef(false)
  useEffect(() => () => { isMounted.current = false }, [])
  const onChangeRef = useRef(onChange)
  useEffect(() => { onChangeRef.current = onChange })
  const { notes, items } = depart
  useEffect(() => {
    if (!isMounted.current) { isMounted.current = true; return }
    onChangeRef.current?.({ depart: { ...(notes !== undefined ? { notes } : {}), ...(items ? { items } : {}) } })
  }, [notes, items])
}

export function useDepartStage(props: StageBodyProps) {
  const [notes, setNotes] = useState<string | undefined>(() => props.plan?.depart?.notes)
  const checklist = useDepartChecklist(props)
  const contacts = useTripContacts(props.trip?._id)
  usePersistDepart(props.onChange, { notes, items: checklist.party.edited })
  return { notes: notes ?? '', setNotes, checklist, contacts }
}
