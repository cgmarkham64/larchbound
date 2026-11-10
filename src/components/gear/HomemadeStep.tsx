import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { EMPTY_MINE, homemadeSchema, type HomemadeValues } from './gearForms.schema'
import { HomemadeFields } from './HomemadeFields'
import { MineFields } from './MineFields'
import { StepFooter } from './StepFooter'

interface Props {
  query: string
  saving: boolean
  onBack: () => void
  onSubmit: (values: HomemadeValues) => void
}

// Something with no catalog entry — a DIY kit, a stuff sack. Never shared.
export function HomemadeStep({ query, saving, onBack, onSubmit }: Props) {
  const methods = useForm<HomemadeValues>({
    resolver: zodResolver(homemadeSchema),
    defaultValues: { ...EMPTY_MINE, name: query.trim(), category: 'other' },
  })

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} className="flex flex-col gap-4">
        <p className="text-body-sm text-text-mid">Homemade gear stays in your closet only — it isn't added to the shared catalog.</p>
        <HomemadeFields />
        <MineFields sizes={[]} catalogWeightGrams={null} />
        <StepFooter onBack={onBack} saving={saving} submitLabel="Add to my closet" />
      </form>
    </FormProvider>
  )
}
