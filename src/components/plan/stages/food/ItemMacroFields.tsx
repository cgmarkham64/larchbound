import { INPUT_CLS, MACRO_FIELDS, ozToGramsText, gramsTextToOz } from './dayMealDialog.helpers'
import type { MealItem } from '../../types'

type ItemMacroFieldsProps = {
  item: MealItem
  onUpdate: (patch: Partial<MealItem>) => void
}

export function ItemMacroFields({ item, onUpdate }: ItemMacroFieldsProps) {
  return (
    <div className="grid grid-cols-6 gap-1.5">
      <label className="block">
        <span className="font-mono text-label text-text-dim block mb-0.5">qty</span>
        <input
          type="number"
          min={1}
          step={1}
          className={`${INPUT_CLS} text-center`}
          value={item.qty ?? 1}
          onChange={e => onUpdate({ qty: Math.max(1, parseInt(e.target.value) || 1) })}
        />
      </label>
      <label className="block">
        <span className="font-mono text-label text-text-dim block mb-0.5">kcal</span>
        <input type="number" min={0} className={INPUT_CLS} placeholder="0" value={item.kcal || ''} onChange={e => onUpdate({ kcal: Number(e.target.value) || 0 })} />
      </label>
      {MACRO_FIELDS.map(f => (
        <label key={f.key} className="block">
          <span className="font-mono text-label text-text-dim block mb-0.5">{f.label} (g)</span>
          <input type="number" min={0} className={INPUT_CLS} placeholder="0" value={item[f.key] || ''} onChange={e => onUpdate({ [f.key]: Number(e.target.value) || 0 })} />
        </label>
      ))}
      <label className="block">
        <span className="font-mono text-label text-text-dim block mb-0.5">weight (g)</span>
        <input
          type="number"
          min={0}
          className={INPUT_CLS}
          placeholder="0"
          value={ozToGramsText(item.weightOz)}
          onChange={e => onUpdate({ weightOz: gramsTextToOz(e.target.value) })}
        />
      </label>
    </div>
  )
}
