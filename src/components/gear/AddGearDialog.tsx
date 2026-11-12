import type { GearItem } from '../../lib/gear'
import { Modal } from '../ui/Modal'
import { IconX } from '../icons'
import { CatalogSearchStep } from './CatalogSearchStep'
import { ExistingProductStep } from './ExistingProductStep'
import { NewProductStep } from './NewProductStep'
import { HomemadeStep } from './HomemadeStep'
import { SaveErrorAlert } from './SaveErrorAlert'
import { useAddGear, type AddGearStep } from './useAddGear'

const STEP_TITLES: Record<AddGearStep['kind'], string> = {
  search: 'Add gear',
  existing: 'Add to your closet',
  new: 'New to the catalog',
  homemade: 'Homemade gear',
}

export function AddGearDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (item: GearItem) => void }) {
  const flow = useAddGear(onAdded)
  const { step } = flow
  const wide = step.kind === 'new'

  return (
    <Modal
      label={STEP_TITLES[step.kind]}
      backdropClassName="p-6 bg-(--color-scrim)"
      panelClassName={`bg-surface border border-border-mid rounded-xl w-full ${wide ? 'max-w-230' : 'max-w-170'} shadow-2xl flex flex-col max-h-full`}
    >
      <div className="flex justify-between items-center px-5.5 py-4 border-b border-border">
        <h2 className="font-heading text-h2 font-extrabold">{STEP_TITLES[step.kind]}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="btn btn-ghost btn-sm"><IconX /></button>
      </div>

      <div className="overflow-y-auto flex-1 px-5.5 py-4 flex flex-col gap-4">
        <SaveErrorAlert error={flow.error} />
        {step.kind === 'search' && (
          <CatalogSearchStep
            query={flow.query}
            onQuery={flow.setQuery}
            onPick={flow.pick}
            onLookUp={flow.lookUp}
            lookupPending={flow.lookupPending}
            onManual={flow.enterManually}
            onHomemade={flow.startHomemade}
          />
        )}
        {step.kind === 'existing' && (
          <ExistingProductStep
            product={step.product}
            saving={flow.saving}
            onBack={flow.back}
            onSubmit={(values) => flow.addExisting(step.product, values)}
          />
        )}
        {step.kind === 'new' && (
          <NewProductStep
            initial={step.initial}
            fromAi={step.fromAi}
            lowConfidence={step.lowConfidence}
            duplicates={step.duplicates}
            exactMatch={step.exactMatch}
            saving={flow.saving}
            onUseExisting={flow.pick}
            onBack={flow.back}
            onSubmit={flow.addNew}
          />
        )}
        {step.kind === 'homemade' && (
          <HomemadeStep query={flow.query} saving={flow.saving} onBack={flow.back} onSubmit={flow.addHomemade} />
        )}
      </div>
    </Modal>
  )
}
