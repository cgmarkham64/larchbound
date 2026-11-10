import { FormProvider, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { GearProduct } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { textToGrams } from './gearForms.helpers'
import { newProductSchema, type NewProductValues } from './gearForms.schema'
import { CatalogEntryFields } from './CatalogEntryFields'
import { MineFields } from './MineFields'
import { DuplicateBanner } from './DuplicateBanner'
import { StepFooter } from './StepFooter'

interface Props {
  initial: NewProductValues
  fromAi: boolean
  lowConfidence: boolean
  duplicates: GearProduct[]
  exactMatch: boolean
  saving: boolean
  onUseExisting: (product: GearProduct) => void
  onBack: () => void
  onSubmit: (values: NewProductValues) => void
}

const SECTION_CLS = 'flex-[1_1_340px] min-w-0 flex flex-col gap-3.5 p-4 rounded-xl'

// A product that isn't in the catalog yet: its shared entry, then the owner's copy.
export function NewProductStep({ initial, fromAi, lowConfidence, duplicates, exactMatch, saving, onUseExisting, onBack, onSubmit }: Props) {
  const sys = useUnitSystem()
  const methods = useForm<NewProductValues>({ resolver: zodResolver(newProductSchema), defaultValues: initial })
  const [sizeRows, variant, catalogWeight] = useWatch({ control: methods.control, name: ['sizes', 'variant', 'catalogWeight'] })
  const sizes = sizeRows.map((s) => s.label.trim()).filter(Boolean)
  const picked = sizeRows.find((s) => s.label.trim() === variant)
  const catalogWeightGrams = textToGrams(picked ? picked.weight : catalogWeight, sys) ?? null

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        {duplicates.length > 0 && <DuplicateBanner duplicates={duplicates} exact={exactMatch} onUse={onUseExisting} />}
        <div className="flex flex-wrap gap-4 items-start">
          <section aria-labelledby="catalog-entry" className={`${SECTION_CLS} border border-border`}>
            <div className="flex justify-between items-baseline gap-2 flex-wrap">
              <h3 id="catalog-entry" className="font-heading text-sub font-bold">Catalog entry</h3>
              {fromAi && (
                <span className={`font-mono text-label tracking-[0.08em] uppercase ${lowConfidence ? 'text-red' : 'text-amber'}`}>
                  {lowConfidence ? 'AI unsure · check closely' : 'AI pre-filled · check it'}
                </span>
              )}
            </div>
            <p className="text-fine text-text-mid">Shared with every LarchBound hiker. Marked unverified until it's reviewed.</p>
            <CatalogEntryFields />
          </section>
          <section aria-labelledby="your-copy" className={`${SECTION_CLS} border border-amber-border bg-amber-dim`}>
            <h3 id="your-copy" className="font-heading text-sub font-bold">Your copy</h3>
            <p className="text-fine text-text-mid">Only you see these.</p>
            <MineFields sizes={sizes.map((label) => ({ value: label, label }))} catalogWeightGrams={catalogWeightGrams} />
          </section>
        </div>
        <StepFooter
          onBack={onBack}
          saving={saving}
          submitLabel={duplicates.length > 0 && !exactMatch ? "Mine's different — add it" : 'Add to catalog and my closet'}
        />
      </form>
    </FormProvider>
  )
}
