import { useMemo, useState } from 'react'
import { useAuthStore } from '../../../../store/auth'
import { effectiveTargets, tripOverrides } from '../../../../lib/macroTargets'
import type { MacroTargets } from '../../../../types/auth'
import type { TargetField } from './foodStage.types'

/**
 * The Food stage's daily targets. Each box holds only what was typed for this
 * trip; an empty box follows the account default. `saved` drops blanks and
 * copies of a default, so a trip never freezes a default it didn't choose.
 */
export function useTripTargets(saved: MacroTargets | undefined) {
  const macroDefaults = useAuthStore(s => s.user?.preferences?.macroTargets)
  const [typed, setTyped] = useState<MacroTargets>(() => tripOverrides(saved, macroDefaults))
  const toSave = useMemo(() => tripOverrides(typed, macroDefaults), [typed, macroDefaults])

  // The saved targets changed under us (reset to the defaults from Preferences) —
  // adopt them. Our own edits land in the cache as `toSave` itself, so they don't.
  const [seen, setSeen] = useState(saved)
  if (saved !== seen) {
    setSeen(saved)
    if (saved !== toSave) setTyped(tripOverrides(saved, macroDefaults))
  }

  return {
    macroDefaults,
    typed,
    toSave,
    targets: effectiveTargets(typed, macroDefaults),
    setTarget: (field: TargetField, value: string) => setTyped(prev => ({ ...prev, [field]: value })),
  }
}
