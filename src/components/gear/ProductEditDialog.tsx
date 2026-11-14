import { useState } from 'react'
import { FormProvider, useForm, useFormContext } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { GearProduct } from '../../lib/gear'
import { useEditCatalogProduct, useSuggestCorrection } from '../../hooks/useGearReview'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { Modal } from '../ui/Modal'
import { IconX } from '../icons'
import { CatalogEntryFields } from './CatalogEntryFields'
import { SaveErrorAlert } from './SaveErrorAlert'
import { GEAR_ERROR_CLS, GEAR_INPUT_CLS, GEAR_LABEL_CLS } from './gear.constants'
import { productEditSchema, type ProductEditValues } from './gearForms.schema'
import { productChanges, productToValues } from './productEdit.helpers'
import { useSaveError } from './useSaveError'

const NOTHING_CHANGED = 'Change something first.'

const COPY = {
  suggest: { title: 'Suggest a correction', intro: 'An admin reviews it before it changes for everyone who owns this.' },
  admin: { title: 'Edit catalog entry', intro: 'Saves for everyone at once — closet items keep their sizes.' },
} as const

function SentForReview({ onClose }: { onClose: () => void }) {
  return (
    <div className="px-5.5 py-8 flex flex-col items-center gap-3 text-center">
      <p className="font-heading text-sub font-bold">Sent for review</p>
      <p className="text-body-sm text-text-mid max-w-90">Thanks — once an admin approves it, the catalog changes for everyone. A weight you've set on your own item stays yours.</p>
      <button type="button" className="btn btn-primary mt-2" onClick={onClose}>Done</button>
    </div>
  )
}

function NoteField() {
  const methods = useFormContext<ProductEditValues>()
  return (
    <label className={GEAR_LABEL_CLS}>
      <span>What's wrong with it? <span className="text-text-dim">(optional)</span></span>
      <textarea {...methods.register('note')} rows={2} placeholder="e.g. Weighed mine on a kitchen scale" className={`${GEAR_INPUT_CLS} resize-y`} />
      {methods.formState.errors.note && <span role="alert" className={GEAR_ERROR_CLS}>{methods.formState.errors.note.message}</span>}
    </label>
  )
}

// A catalog product's shared fields: someone suggesting a correction, or an admin editing it directly.
export function ProductEditDialog({ product, mode, onClose }: { product: GearProduct; mode: 'suggest' | 'admin'; onClose: () => void }) {
  const sys = useUnitSystem()
  const [initial] = useState(() => productToValues(product, sys))
  const methods = useForm<ProductEditValues>({ resolver: zodResolver(productEditSchema), defaultValues: initial })
  const { error, setError, run } = useSaveError()
  const [sent, setSent] = useState(false)
  const suggest = useSuggestCorrection()
  const edit = useEditCatalogProduct()
  const busy = suggest.isPending || edit.isPending
  const canVerify = mode === 'admin' && product.status === 'unverified'

  const submit = (verify: boolean) => methods.handleSubmit(async (values) => {
    const changes = productChanges(product, initial, values, sys)
    if (Object.keys(changes).length === 0 && !verify) return setError(NOTHING_CHANGED)
    if (mode === 'suggest') {
      if (await run(() => suggest.mutateAsync({ productId: product._id, changes, note: values.note }))) setSent(true)
    } else if (await run(() => edit.mutateAsync({ id: product._id, changes, status: verify ? 'verified' : undefined }))) {
      onClose()
    }
  })

  return (
    <Modal label={COPY[mode].title} onClose={busy ? undefined : onClose} backdropClassName="p-6 bg-(--color-scrim)" panelClassName="bg-surface border border-border-mid rounded-xl w-full max-w-150 shadow-2xl flex flex-col max-h-full">
      <div className="flex items-start gap-3 px-5.5 py-4 border-b border-border">
        <div className="flex-1 min-w-0">
          <div className="font-mono text-label tracking-[0.14em] uppercase text-text-dim">{product.brand} · {product.name}</div>
          <h2 className="font-heading text-h2 font-extrabold">{COPY[mode].title}</h2>
          <p className="text-fine text-text-mid">{COPY[mode].intro}</p>
        </div>
        <button type="button" aria-label="Close" onClick={onClose} disabled={busy} className="btn btn-ghost btn-sm"><IconX /></button>
      </div>

      {sent ? <SentForReview onClose={onClose} /> : (
        <FormProvider {...methods}>
          <form onSubmit={submit(false)} className="flex flex-col flex-1 min-h-0">
            <div className="overflow-y-auto px-5.5 py-5 flex flex-col gap-4">
              <SaveErrorAlert error={error} />
              <CatalogEntryFields />
              {mode === 'suggest' && <NoteField />}
            </div>
            <div className="flex justify-end items-center gap-2 px-5.5 py-3.5 border-t border-border">
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Cancel</button>
              {canVerify && <button type="button" className="btn btn-ghost" disabled={busy} onClick={submit(true)}>Save &amp; verify</button>}
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : mode === 'suggest' ? 'Send for review' : 'Save'}
              </button>
            </div>
          </form>
        </FormProvider>
      )}
    </Modal>
  )
}
