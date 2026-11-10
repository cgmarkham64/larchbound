import { useFormContext } from 'react-hook-form'
import { GEAR_CATEGORIES } from '../../types'
import { GEAR_CATEGORY_LABELS, GEAR_ERROR_CLS, GEAR_INPUT_CLS, GEAR_SELECT_CLS, GEAR_LABEL_CLS } from './gear.constants'
import type { HomemadeValues } from './gearForms.schema'

// A homemade item's name and category — it has no catalog entry. Used inside a FormProvider.
export function HomemadeFields() {
  const { register, formState: { errors } } = useFormContext<HomemadeValues>()
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className={GEAR_LABEL_CLS}>
        Name
        <input {...register('name')} placeholder="e.g. First aid kit" className={GEAR_INPUT_CLS} />
        {errors.name && <span role="alert" className={GEAR_ERROR_CLS}>{errors.name.message}</span>}
      </label>
      <label className={GEAR_LABEL_CLS}>
        Category
        <select {...register('category')} className={GEAR_SELECT_CLS}>
          {GEAR_CATEGORIES.map((c) => <option key={c} value={c}>{GEAR_CATEGORY_LABELS[c]}</option>)}
        </select>
      </label>
    </div>
  )
}
