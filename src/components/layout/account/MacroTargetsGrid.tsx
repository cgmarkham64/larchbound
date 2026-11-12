import { useId } from 'react'
import type { MacroTargets } from '../../../types/auth'
import { InfoTooltip } from './InfoTooltip'

const MACRO_FIELDS = [
  { key: 'calories', label: 'Calories', placeholder: 'e.g. 3,800' },
  { key: 'protein',  label: 'Protein',  placeholder: 'Optional' },
  { key: 'fat',      label: 'Fat',      placeholder: 'Optional' },
  { key: 'carbs',    label: 'Carbs',    placeholder: 'Optional' },
] as const

export function MacroTargetsGrid({ macroTargets, onChange }: {
  macroTargets: MacroTargets | undefined
  onChange: (key: keyof MacroTargets, value: string) => void
}) {
  const uid = useId()
  return (
    <div className="border-t border-border pt-4 flex flex-col gap-3">
      <div className="flex items-center gap-1.5">
        <label className="font-mono text-label tracking-[0.12em] uppercase text-text-dim">Daily macro targets</label>
        <InfoTooltip text="Your Food stage targets on every trip that doesn't set its own. Calories also anchors its route-based per-day suggestion (plus mileage/elevation effort). Protein, fat and carbs are optional — fill them in only if you track them." />
      </div>
      <div className="grid grid-cols-4 gap-2.5">
        {MACRO_FIELDS.map(f => (
          <div key={f.key}>
            <label htmlFor={`${uid}-${f.key}`} className="font-mono text-label tracking-[0.12em] uppercase text-text-dim mb-1 block">{f.label}</label>
            <input
              id={`${uid}-${f.key}`}
              className="w-full px-2.5 py-2 border border-border rounded-sm text-body-sm bg-surface-2 text-text outline-none font-mono focus:border-border-mid transition-colors placeholder:text-text-dim"
              placeholder={f.placeholder}
              value={macroTargets?.[f.key] ?? ''}
              onChange={e => onChange(f.key, e.target.value)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
