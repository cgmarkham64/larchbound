import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Modal } from '../ui/Modal'
import { GEAR_ERROR_CLS, GEAR_INPUT_CLS, GEAR_LABEL_CLS } from '../gear/gear.constants'
import { MAX_CONTACT_NAME, MAX_CONTACT_PHONE, MAX_CONTACT_RELATIONSHIP } from '../../lib/contacts'
import { contactFormSchema, EMPTY_CONTACT, type ContactValues } from './contactForm.schema'

export type SaveChoice = 'every' | 'trip'

interface Props {
  title: string
  initial?: ContactValues
  /**
   * 'single': one Save button. 'every-or-trip': editing a usual contact from a
   * trip — "Save for every trip" or "Just this trip". 'add-to-trip': adding from
   * a trip, with a "Use on every trip" tick box starting as `everyTripDefault`.
   */
  mode: 'single' | 'every-or-trip' | 'add-to-trip'
  everyTripDefault?: boolean
  onSave: (values: ContactValues, choice: SaveChoice) => void
  deleteLabel?: string
  onDelete?: () => void
  onClose: () => void
}

type FormValues = ContactValues & { everyTrip: boolean }

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className={GEAR_LABEL_CLS}>
      {label}
      {children}
      {error && <span className={GEAR_ERROR_CLS}>{error}</span>}
    </label>
  )
}

/** Add or edit one emergency contact. Only what a rescue needs: no notes. */
export function ContactDialog({ title, initial = EMPTY_CONTACT, mode, everyTripDefault = false, onSave, deleteLabel, onDelete, onClose }: Props) {
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(contactFormSchema.extend({ everyTrip: contactFormSchema.shape.expectsCheckIn })),
    defaultValues: { ...initial, everyTrip: everyTripDefault },
  })
  const save = (choice?: SaveChoice) => handleSubmit(({ everyTrip, ...values }) => {
    onSave(values, choice ?? (mode === 'add-to-trip' && !everyTrip ? 'trip' : 'every'))
    onClose()
  })

  return (
    <Modal label={title} onClose={onClose} zIndexClassName="z-1002" panelClassName="bg-surface border border-border-mid rounded-lg w-full max-w-md mx-4 p-5">
      <form onSubmit={save()} className="flex flex-col gap-3.5">
        <h2 className="font-heading text-sub font-extrabold text-text">{title}</h2>
        <Field label="Name" error={errors.name?.message}>
          <input {...register('name')} autoFocus maxLength={MAX_CONTACT_NAME} className={GEAR_INPUT_CLS} />
        </Field>
        <Field label="Relationship (optional)" error={errors.relationship?.message}>
          <input {...register('relationship')} maxLength={MAX_CONTACT_RELATIONSHIP} placeholder="Partner, Mom, County SAR…" className={GEAR_INPUT_CLS} />
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          <input {...register('phone')} type="tel" maxLength={MAX_CONTACT_PHONE} className={GEAR_INPUT_CLS} />
        </Field>
        <label className="flex items-center gap-2 text-body-sm text-text-mid">
          <input type="checkbox" {...register('expectsCheckIn')} />
          Expects a check-in — raises the alarm if I'm overdue
        </label>
        {mode === 'add-to-trip' && (
          <label className="flex items-center gap-2 text-body-sm text-text-mid">
            <input type="checkbox" {...register('everyTrip')} />
            Use on every trip
          </label>
        )}
        <p className="font-mono text-label text-text-dim">Only you see your contacts — never your trip partners.</p>
        <div className="flex items-center gap-2 pt-1">
          {onDelete && <button type="button" onClick={() => { onDelete(); onClose() }} className="btn btn-sm btn-ghost text-red mr-auto">{deleteLabel ?? 'Delete'}</button>}
          <button type="button" onClick={onClose} className={`btn btn-sm btn-ghost ${onDelete ? '' : 'ml-auto'}`}>Cancel</button>
          {mode === 'every-or-trip'
            ? <>
                <button type="button" onClick={save('trip')} className="btn btn-sm btn-ghost">Just this trip</button>
                <button type="button" onClick={save('every')} className="btn btn-sm btn-primary">Save for every trip</button>
              </>
            : <button type="submit" className="btn btn-sm btn-primary">Save</button>}
        </div>
      </form>
    </Modal>
  )
}
