import { useFormContext, useWatch } from 'react-hook-form'
import { GEAR_CATEGORIES } from '../../types'
import { GEAR_CATEGORY_LABELS, GEAR_ERROR_CLS, GEAR_INPUT_CLS, GEAR_SELECT_CLS, GEAR_LABEL_CLS } from './gear.constants'
import type { NewProductValues } from './gearForms.schema'
import { SizeFields } from './SizeFields'

// The shared catalog entry for a product being added. Used inside a FormProvider.
export function CatalogEntryFields() {
  const { register, control, formState: { errors } } = useFormContext<NewProductValues>()
  const category = useWatch({ control, name: 'category' })

  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-2 gap-3">
        <label className={GEAR_LABEL_CLS}>
          Brand
          <input {...register('brand')} className={GEAR_INPUT_CLS} />
          {errors.brand && <span role="alert" className={GEAR_ERROR_CLS}>{errors.brand.message}</span>}
        </label>
        <label className={GEAR_LABEL_CLS}>
          Category
          <select {...register('category')} className={GEAR_SELECT_CLS}>
            {GEAR_CATEGORIES.map((c) => <option key={c} value={c}>{GEAR_CATEGORY_LABELS[c]}</option>)}
          </select>
        </label>
      </div>
      <label className={GEAR_LABEL_CLS}>
        Product name
        <input {...register('productName')} placeholder="Without the brand, e.g. Mariposa 60" className={GEAR_INPUT_CLS} />
        {errors.productName && <span role="alert" className={GEAR_ERROR_CLS}>{errors.productName.message}</span>}
      </label>

      <SizeFields />

      <div className="grid grid-cols-2 gap-3">
        {(category === 'pack' || category === 'food-storage' || category === 'water') && (
          <label className={GEAR_LABEL_CLS}>
            {category === 'water' ? 'Holds (L)' : 'Volume (L)'}
            <input {...register('volumeL')} inputMode="decimal" className={`${GEAR_INPUT_CLS} font-mono`} />
            {errors.volumeL && <span role="alert" className={GEAR_ERROR_CLS}>{errors.volumeL.message}</span>}
          </label>
        )}
        {category === 'food-storage' && (
          <label className={GEAR_LABEL_CLS}>
            Type
            <select {...register('sidedness')} className={GEAR_SELECT_CLS}>
              <option value="">Not sure</option>
              <option value="hard">Hard-sided (canister)</option>
              <option value="soft">Soft-sided (bear bag)</option>
            </select>
          </label>
        )}
      </div>

      <label className={GEAR_LABEL_CLS}>
        Manufacturer link
        <input {...register('link')} type="url" placeholder="https://" className={GEAR_INPUT_CLS} />
        {errors.link && <span role="alert" className={GEAR_ERROR_CLS}>{errors.link.message}</span>}
      </label>
    </div>
  )
}
