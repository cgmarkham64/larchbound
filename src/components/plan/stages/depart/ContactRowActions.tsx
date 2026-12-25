import type { ShownContact } from '../../../contacts/contacts.helpers'

interface Props {
  contact: ShownContact
  onEdit: () => void
  onLeaveOff: () => void
  onMakeUsual: () => void
}

const ACTION_CLS = 'bg-transparent border-none p-0 cursor-pointer font-mono text-label text-text-dim hover:text-amber transition-colors'

/** A contact row's actions on a trip: edit, and leave off (usual) or keep for every trip (this trip's). */
export function ContactRowActions({ contact, onEdit, onLeaveOff, onMakeUsual }: Props) {
  return (
    <>
      <button type="button" onClick={onEdit} aria-label={`Edit ${contact.name}`} className={ACTION_CLS}>Edit</button>
      {contact.scope === 'usual'
        ? <button type="button" onClick={onLeaveOff} aria-label={`Leave ${contact.name} off this trip`} className={ACTION_CLS}>Leave off</button>
        : <button type="button" onClick={onMakeUsual} aria-label={`Use ${contact.name} on every trip`} className={ACTION_CLS}>Every trip</button>}
    </>
  )
}
