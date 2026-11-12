import { useFieldArray, useFormContext } from 'react-hook-form'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { itemWeightUnit } from '../../lib/units'
import { IconX, ICON_SM } from '../icons'
import { GEAR_ERROR_CLS, GEAR_INPUT_CLS } from './gear.constants'
import type { NewProductValues } from './gearForms.schema'

// A product's sizes, each with a weight — or its one weight when it has no sizes.
export function SizeFields() {
  const { register, formState: { errors } } = useFormContext<NewProductValues>()
  const { fields, append, remove } = useFieldArray<NewProductValues>({ name: 'sizes' })
  const unit = itemWeightUnit(useUnitSystem())

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-body-sm text-text-mid">Sizes and weights</span>
      {fields.length === 0 ? (
        <label className="flex items-center gap-2 text-body-sm text-text-mid">
          <span className="sr-only">Weight</span>
          <input {...register('catalogWeight')} inputMode="decimal" placeholder="Weight" className={`${GEAR_INPUT_CLS} font-mono`} />
          <span className="font-mono">{unit}</span>
        </label>
      ) : fields.map((field, i) => (
        <div key={field.id} className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <input {...register(`sizes.${i}.label`)} aria-label={`Size ${i + 1} name`} placeholder="Size" className={GEAR_INPUT_CLS} />
            <input {...register(`sizes.${i}.weight`)} aria-label={`Size ${i + 1} weight`} inputMode="decimal" placeholder="Weight" className={`${GEAR_INPUT_CLS} font-mono`} />
            <span className="font-mono text-text-mid">{unit}</span>
            <button type="button" aria-label={`Remove size ${i + 1}`} onClick={() => remove(i)} className="btn-icon-action del"><IconX size={ICON_SM} /></button>
          </div>
          {errors.sizes?.[i]?.label && <span role="alert" className={GEAR_ERROR_CLS}>{errors.sizes[i].label.message}</span>}
          {errors.sizes?.[i]?.weight && <span role="alert" className={GEAR_ERROR_CLS}>{errors.sizes[i].weight.message}</span>}
        </div>
      ))}
      {(errors.sizes?.message ?? errors.sizes?.root?.message) && (
        <span role="alert" className={GEAR_ERROR_CLS}>{errors.sizes.message ?? errors.sizes.root?.message}</span>
      )}
      {errors.catalogWeight && <span role="alert" className={GEAR_ERROR_CLS}>{errors.catalogWeight.message}</span>}
      <button type="button" onClick={() => append({ label: '', weight: '' })} className="btn-text text-amber hover:text-amber-hover self-start">
        + {fields.length === 0 ? 'It comes in sizes' : 'Add a size'}
      </button>
    </div>
  )
}
