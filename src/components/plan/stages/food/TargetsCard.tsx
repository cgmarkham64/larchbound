import { useId } from 'react'
import { isOverridden } from '../../../../lib/macroTargets'
import type { MacroTargets } from '../../../../types/auth'
import { TARGET_FIELDS } from './foodStage.helpers'
import type { TargetField } from './foodStage.types'

type TargetsCardProps = {
  /** What's typed for this trip — an empty box follows the default. */
  typed: MacroTargets
  defaults: MacroTargets | undefined
  suggestedAvgKcal?: number
  onTargetChange: (field: TargetField, value: string) => void
}

const HINT_CLS = 'font-mono text-label mt-1 text-left'

// Following the default needs no hint — it shows as the placeholder.
function UseDefault({ field, typed, defaults, onReset }: {
  field: TargetField
  typed: MacroTargets
  defaults: MacroTargets | undefined
  onReset: () => void
}) {
  const defaultValue = defaults?.[field]?.trim()
  if (!defaultValue || !isOverridden(field, typed, defaults)) return null
  return (
    <button type="button" onClick={onReset} className={`${HINT_CLS} block text-amber hover:underline cursor-pointer`}>
      Use default ({defaultValue})
    </button>
  )
}

export function TargetsCard({ typed, defaults, suggestedAvgKcal, onTargetChange }: TargetsCardProps) {
  const uid = useId()
  const caloriesBlank = !(typed.calories?.trim() || defaults?.calories?.trim())
  const showSuggestion = suggestedAvgKcal !== undefined && caloriesBlank
  return (
    <div className="bg-surface border border-border rounded-lg p-[18px]">
      <div className="font-mono text-label tracking-[0.16em] uppercase text-text-dim mb-3">Daily targets</div>
      <div className="grid grid-cols-4 gap-2.5">
        {TARGET_FIELDS.map(f => (
          <div key={f.key}>
            <label
              htmlFor={`${uid}-${f.key}`}
              className="font-mono text-label tracking-[0.14em] uppercase text-text-dim mb-1 block"
            >
              {f.label}
            </label>
            <input
              id={`${uid}-${f.key}`}
              // A default shows as the placeholder, brighter than an example.
              className={`w-full px-2.5 py-1.5 border border-border rounded-sm text-body-sm bg-surface-2 text-text outline-none font-mono focus:border-border-mid transition-colors ${defaults?.[f.key]?.trim() ? 'placeholder:text-text-mid' : 'placeholder:text-text-dim'}`}
              placeholder={defaults?.[f.key]?.trim() || f.placeholder}
              value={typed[f.key] ?? ''}
              onChange={e => onTargetChange(f.key, e.target.value)}
            />
            <UseDefault field={f.key} typed={typed} defaults={defaults} onReset={() => onTargetChange(f.key, '')} />
            {f.key === 'calories' && showSuggestion && (
              <button
                type="button"
                onClick={() => onTargetChange('calories', String(suggestedAvgKcal))}
                className={`${HINT_CLS} text-amber hover:underline cursor-pointer`}
              >
                Suggested {suggestedAvgKcal.toLocaleString()} (from route) · use
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
