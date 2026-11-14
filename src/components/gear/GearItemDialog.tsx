import { useState } from 'react'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { GearItem, GearItemInput } from '../../lib/gear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { fmtItemWeight } from '../../lib/units'
import { Modal } from '../ui/Modal'
import { ConfirmDialog } from '../trip/ConfirmDialog'
import { IconGearCategory, IconX, ICON_LG } from '../icons'
import { HomemadeFields } from './HomemadeFields'
import { MineFields } from './MineFields'
import { GEAR_CATEGORY_LABELS } from './gear.constants'
import { editedOverrides, homemadeToInput, itemToMineValues, mineToInput } from './gearForms.helpers'
import { homemadeSchema, type HomemadeValues } from './gearForms.schema'
import { useGearItemActions } from './useGearItemActions'
import { SaveErrorAlert } from './SaveErrorAlert'
import { ProductEditDialog } from './ProductEditDialog'

function CatalogWeight({ item }: { item: GearItem }) {
  const sys = useUnitSystem()
  const { weightGrams, catalogWeightGrams, modified } = item.resolved
  if (catalogWeightGrams == null) return null
  return (
    <p className="text-fine text-text-mid">
      Catalog weight <span className="font-mono text-text">{fmtItemWeight(catalogWeightGrams, sys)}</span>
      {modified && <> · yours <span className="font-mono text-amber">{fmtItemWeight(weightGrams, sys)}</span> (only you see it)</>}
    </p>
  )
}

function ItemDialogHeader({ item, onSuggest, onClose }: { item: GearItem; onSuggest: () => void; onClose: () => void }) {
  return (
    <div className="flex items-start gap-3 px-5.5 py-4 border-b border-border">
      <span className="text-amber mt-1"><IconGearCategory category={item.resolved.category} size={ICON_LG} /></span>
      <div className="flex-1 min-w-0">
        <div className="font-mono text-label tracking-[0.14em] uppercase text-text-dim">
          {[item.resolved.brand ?? (item.product ? null : 'Homemade'), GEAR_CATEGORY_LABELS[item.resolved.category]].filter(Boolean).join(' · ')}
        </div>
        <h2 className="font-heading text-h2 font-extrabold">{item.resolved.name}</h2>
        <CatalogWeight item={item} />
        {item.product && (
          <button type="button" onClick={onSuggest} className="btn-text text-fine text-amber hover:text-amber-hover mt-0.5">
            Catalog details wrong? Suggest a correction
          </button>
        )}
      </div>
      <button type="button" aria-label="Close" onClick={onClose} className="btn btn-ghost btn-sm"><IconX /></button>
    </div>
  )
}

// One owned item: its own fields are editable; the catalog's are shown, not edited here.
export function GearItemDialog({ item, loadoutCount, onClose }: { item: GearItem; loadoutCount: number; onClose: () => void }) {
  const sys = useUnitSystem()
  const { error, save, confirmDelete, confirmingDelete, setConfirmingDelete, busy, saving, deleting } = useGearItemActions(item, onClose)
  const homemade = !item.product
  const [suggesting, setSuggesting] = useState(false)
  // Catalog items get their own name and category here too, so one schema fits both; only homemade ones send them.
  const initial = itemToMineValues(item, sys)
  const methods = useForm<HomemadeValues>({
    resolver: zodResolver(homemadeSchema),
    defaultValues: { ...initial, name: item.resolved.name, category: item.resolved.category },
  })
  const sizes = (item.product?.variants ?? []).map((v) => ({ value: v._id, label: v.label }))

  /** Saves the form — with `retired` flipped when it's the Retire / Bring back button, so edits aren't lost. */
  function submit(values: HomemadeValues, extra: Pick<GearItemInput, 'retired'> = {}) {
    const input = homemade ? homemadeToInput(values, sys) : mineToInput(values, sys)
    // Compared as text: the box started as the saved weight, rounded for display.
    const weightChanged = values.weight.trim() !== initial.weight
    const size = !homemade && values.variant ? { variantId: values.variant } : {}
    return save({ ...input, overrides: editedOverrides(item, input.overrides, weightChanged), ...size, ...extra })
  }
  const toggleRetired = methods.handleSubmit((values) => submit(values, { retired: !item.retired }))

  return (
    <>
      <Modal label={item.resolved.name} onClose={onClose} backdropClassName="p-6 bg-(--color-scrim)" panelClassName="bg-surface border border-border-mid rounded-xl w-full max-w-150 shadow-2xl flex flex-col max-h-full">
        <ItemDialogHeader item={item} onSuggest={() => setSuggesting(true)} onClose={onClose} />

        <FormProvider {...methods}>
          <form onSubmit={methods.handleSubmit((values) => submit(values))} className="flex flex-col flex-1 min-h-0">
            <div className="overflow-y-auto px-5.5 py-5 flex flex-col gap-4">
              <SaveErrorAlert error={error} />
              {homemade && <HomemadeFields />}
              <MineFields sizes={sizes} catalogWeightGrams={item.resolved.catalogWeightGrams} />
            </div>
            <div className="flex justify-between items-center gap-2 flex-wrap px-5.5 py-3.5 border-t border-border">
              <div className="flex gap-2">
                <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => setConfirmingDelete(true)}>Delete</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={toggleRetired}>
                  {item.retired ? 'Bring back' : 'Retire'}
                </button>
              </div>
              <button type="submit" className="btn btn-primary" disabled={busy}>{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </form>
        </FormProvider>
      </Modal>

      {suggesting && item.product && <ProductEditDialog product={item.product} mode="suggest" onClose={() => setSuggesting(false)} />}

      {confirmingDelete && (
        <ConfirmDialog
          title="Delete this gear?"
          body={<p className="text-body-sm text-text-mid">{item.resolved.name} leaves your closet{loadoutCount > 0 ? ` and ${loadoutCount === 1 ? 'the loadout' : `all ${loadoutCount} loadouts`} it's in` : ''}. Retire it instead to keep it in past trips' records.</p>}
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={deleting}
          onConfirm={confirmDelete}
          onClose={() => setConfirmingDelete(false)}
        />
      )}
    </>
  )
}
