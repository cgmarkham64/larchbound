import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { GearProduct } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { MineFields } from './MineFields'
import { StepFooter } from './StepFooter'
import { GEAR_CATEGORY_LABELS } from './gear.constants'
import { EMPTY_MINE, mineSchema, type MineValues } from './gearForms.schema'

interface Props {
  product: GearProduct
  saving: boolean
  onBack: () => void
  onSubmit: (values: MineValues) => void
}

// Adding a catalog product to the closet: just the owner's own fields.
export function ExistingProductStep({ product, saving, onBack, onSubmit }: Props) {
  const sys = useUnitSystem()
  const methods = useForm<MineValues>({
    resolver: zodResolver(mineSchema),
    defaultValues: { ...EMPTY_MINE, variant: product.variants.length === 1 ? product.variants[0]._id : '' },
  })
  const sizes = product.variants.map((v) => ({ value: v._id, label: `${v.label}${v.weightGrams == null ? '' : ` · ${fmtItemWeight(v.weightGrams, sys)}`}` }))
  const variant = useWatch({ control: methods.control, name: 'variant' })
  const picked = product.variants.find((v) => v._id === variant)

  function submit(values: MineValues) {
    if (product.variants.length > 0 && !values.variant) {
      methods.setError('variant', { message: 'Pick your size' })
      return
    }
    onSubmit(values)
  }

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(submit)} className="flex flex-col gap-4">
        <div className="px-3.5 py-3 rounded-md border border-border bg-surface-2">
          <div className="font-mono text-label tracking-[0.14em] uppercase text-text-dim">
            {product.brand} · {GEAR_CATEGORY_LABELS[product.category]}
          </div>
          <div className="font-heading text-sub font-bold">{product.name}</div>
        </div>
        <MineFields sizes={sizes} catalogWeightGrams={picked?.weightGrams ?? product.weightGrams} />
        <StepFooter onBack={onBack} saving={saving} submitLabel="Add to my closet" />
      </form>
    </FormProvider>
  )
}
