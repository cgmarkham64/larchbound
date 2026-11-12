import { useId } from 'react'
import type { MacroTargets } from '../../../types/auth'
import { MACRO_KEYS, MACRO_LABELS, MACRO_PLACEHOLDERS } from '../../../lib/macroTargets'
import { InfoTooltip } from './InfoTooltip'

export function MacroTargetsGrid({ macroTargets, onChange }: {
  macroTargets: MacroTargets | undefined
  onChange: (key: keyof MacroTargets, value: string) => void
}) {
  const uid = useId()
  return (
    <div className="border-t border-border pt-4 flex flex-col gap-3">
      <div className="flex items-center gap-1.5">
        <label className="font-mono text-label tracking-[0.12em] uppercase text-text-dim">Daily macro targets</label>
        <InfoTooltip text="Your Food stage targets on every trip that doesn't set its own. Calories also anchors its route-based per-day suggestion (plus mileage/elevation effort). Fat, carbs and protein are optional — fill them in only if you track them." />
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {MACRO_KEYS.map(key => (
          <div key={key}>
            <label htmlFor={`${uid}-${key}`} className="font-mono text-label tracking-[0.12em] uppercase text-text-dim mb-1 block">{MACRO_LABELS[key]}</label>
            <input
              id={`${uid}-${key}`}
              className="w-full px-2.5 py-2 border border-border rounded-sm text-body-sm bg-surface-2 text-text outline-none font-mono focus:border-border-mid transition-colors placeholder:text-text-dim"
              placeholder={MACRO_PLACEHOLDERS[key]}
              value={macroTargets?.[key] ?? ''}
              onChange={e => onChange(key, e.target.value)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
