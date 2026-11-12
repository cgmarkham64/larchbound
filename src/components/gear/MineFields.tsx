import { useFormContext } from 'react-hook-form'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { itemWeightUnit, toDisplayItemWeight } from '../../lib/units'
import { GEAR_USES } from '../../types'
import { GEAR_ERROR_CLS, GEAR_INPUT_CLS, GEAR_SELECT_CLS, GEAR_LABEL_CLS, GEAR_USE_LABELS } from './gear.constants'
import type { MineValues } from './gearForms.schema'

interface Props {
  /** Sizes to pick from: id (or label, for a product being added) and what to show. */
  sizes: Array<{ value: string; label: string }>
  /** What the catalog says this weighs — the weight box's placeholder. */
  catalogWeightGrams: number | null
}

const USE_CLS = 'inline-flex items-center gap-1.5 min-h-9 px-3 rounded-full border border-border text-body-sm text-text-mid cursor-pointer has-checked:border-amber has-checked:bg-amber-dim has-checked:text-text'

// The owner's own fields — only they see these. Used inside a FormProvider.
export function MineFields({ sizes, catalogWeightGrams }: Props) {
  const { register, formState: { errors } } = useFormContext<MineValues>()
  const sys = useUnitSystem()
  const unit = itemWeightUnit(sys)

  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        {sizes.length > 0 && (
          <label className={GEAR_LABEL_CLS}>
            Your size
            <select {...register('variant')} className={GEAR_SELECT_CLS}>
              <option value="">Pick one</option>
              {sizes.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            {errors.variant && <span role="alert" className={GEAR_ERROR_CLS}>{errors.variant.message}</span>}
          </label>
        )}
        <label className={GEAR_LABEL_CLS}>
          Color
          <input {...register('color')} className={GEAR_INPUT_CLS} />
          {errors.color && <span role="alert" className={GEAR_ERROR_CLS}>{errors.color.message}</span>}
        </label>
        <label className={GEAR_LABEL_CLS}>
          Purchased
          <input type="date" {...register('purchaseDate')} className={GEAR_INPUT_CLS} />
        </label>
      </div>

      <label className={GEAR_LABEL_CLS}>
        Your weight, if it's different
        <span className="flex items-center gap-2">
          <input
            {...register('weight')}
            inputMode="decimal"
            placeholder={catalogWeightGrams == null ? '' : toDisplayItemWeight(catalogWeightGrams, sys)}
            className={`${GEAR_INPUT_CLS} font-mono`}
          />
          <span className="font-mono text-text-mid">{unit}</span>
        </span>
        <span className="text-caption text-text-dim">Say you trimmed it — only you see this weight.</span>
        {errors.weight && <span role="alert" className={GEAR_ERROR_CLS}>{errors.weight.message}</span>}
      </label>

      <fieldset className="m-0 p-0 border-none">
        <legend className="text-body-sm text-text-mid mb-1.5">Usually</legend>
        <div className="flex flex-wrap gap-1.5">
          {GEAR_USES.map((use) => (
            <label key={use} className={USE_CLS}>
              <input type="radio" value={use} {...register('defaultUse')} className="accent-amber" />
              {GEAR_USE_LABELS[use]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className={GEAR_LABEL_CLS}>
        Notes
        <textarea {...register('notes')} rows={2} placeholder="Anything worth remembering" className={`${GEAR_INPUT_CLS} resize-y`} />
        {errors.notes && <span role="alert" className={GEAR_ERROR_CLS}>{errors.notes.message}</span>}
      </label>
    </div>
  )
}
