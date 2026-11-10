import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { GroupItem } from '../../../../lib/planGear'
import { useUnitSystem } from '../../../../hooks/useUnitSystem'
import { fromDisplayItemWeight, itemWeightUnit } from '../../../../lib/units'
import { GEAR_CATEGORIES } from '../../../../types'
import { GEAR_CATEGORY_LABELS, GEAR_ERROR_CLS, GEAR_INPUT_CLS, GEAR_SELECT_CLS, GEAR_LABEL_CLS } from '../../../gear/gear.constants'
import { MAX_NAME_LENGTH, numberText } from '../../../gear/gearForms.schema'

const schema = z.object({
  name: z.string().trim().min(1, 'Name it').max(MAX_NAME_LENGTH),
  category: z.enum(GEAR_CATEGORIES),
  weight: numberText,
})

type Values = z.infer<typeof schema>

interface Props {
  carrierSub: string | null
  onAdd: (item: GroupItem) => void
  onCancel: () => void
}

/** Group gear nobody has in their closet — rented bear spray, a borrowed stove. */
export function AddGroupItemForm({ carrierSub, onAdd, onCancel }: Props) {
  const sys = useUnitSystem()
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', category: 'other', weight: '' },
  })

  const submit = handleSubmit(({ name, category, weight }) => onAdd({
    id: crypto.randomUUID(), name, category, qty: 1, carriedBySub: carrierSub,
    weightGrams: weight === '' ? null : fromDisplayItemWeight(Number(weight), sys),
  }))

  return (
    <form onSubmit={submit} aria-label="Add group gear" className="flex gap-3 items-end flex-wrap px-[18px] py-3.5 border-t border-border bg-surface-2">
      <label className={`${GEAR_LABEL_CLS} flex-[2_1_200px]`}>
        Name
        <input {...register('name')} autoFocus className={GEAR_INPUT_CLS} />
        {errors.name && <span className={GEAR_ERROR_CLS}>{errors.name.message}</span>}
      </label>
      <label className={`${GEAR_LABEL_CLS} flex-[1_1_140px]`}>
        Category
        <select {...register('category')} className={GEAR_SELECT_CLS}>
          {GEAR_CATEGORIES.map((c) => <option key={c} value={c}>{GEAR_CATEGORY_LABELS[c]}</option>)}
        </select>
      </label>
      <label className={`${GEAR_LABEL_CLS} flex-[0_1_110px]`}>
        Weight ({itemWeightUnit(sys)})
        <input {...register('weight')} inputMode="decimal" className={GEAR_INPUT_CLS} />
        {errors.weight && <span className={GEAR_ERROR_CLS}>{errors.weight.message}</span>}
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-sm btn-primary">Add</button>
      </div>
    </form>
  )
}
