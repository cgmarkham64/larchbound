import { useState } from 'react'
import { IconPlus, ICON_SM } from '../../icons'
import { useMyContacts, useSaveMyContacts } from '../../../hooks/useMyContacts'
import { MAX_CONTACTS, type EmergencyContact } from '../../../lib/contacts'
import { ContactRow } from '../../contacts/ContactRow'
import { ContactDialog } from '../../contacts/ContactDialog'
import { fromFormValues, toFormValues } from '../../contacts/contactForm.schema'
import { replaceContact, withoutContact } from '../../contacts/contacts.helpers'

type Editing = { kind: 'add' } | { kind: 'edit'; contact: EmergencyContact } | null

const LINK_CLS = 'bg-transparent border-none p-0 cursor-pointer font-mono text-label text-text-dim hover:text-amber transition-colors'
const ADD_CLS = 'inline-flex items-center gap-1.5 py-1 bg-transparent border-none cursor-pointer font-heading text-label font-bold tracking-[0.08em] uppercase text-text-dim hover:text-amber transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

/** The caller's usual emergency contacts — every trip shows them unless left off there. */
export function ContactsTab() {
  const { data: contacts = [], isPending } = useMyContacts()
  const { save, latest, failed } = useSaveMyContacts()
  const [editing, setEditing] = useState<Editing>(null)
  const close = () => setEditing(null)

  return (
    <section aria-label="Emergency contacts" className="flex flex-col gap-2">
      <p className="text-body-sm text-text-mid">
        Your usual emergency contacts appear on every trip, where you can leave one off or add others just for that trip. Only you see them.
      </p>
      {isPending && <p className="text-body-sm text-text-dim">Loading…</p>}
      {!isPending && contacts.length === 0 && <p className="text-body-sm text-text-dim">No contacts yet.</p>}
      <div>
        {contacts.map(c => (
          <ContactRow key={c.id} contact={c} actions={
            <button type="button" onClick={() => setEditing({ kind: 'edit', contact: c })} aria-label={`Edit ${c.name}`} className={LINK_CLS}>Edit</button>
          } />
        ))}
      </div>
      {failed && <p role="alert" className="font-mono text-label text-red">Couldn't save. Showing what was saved.</p>}
      <button type="button" onClick={() => setEditing({ kind: 'add' })} disabled={isPending || contacts.length >= MAX_CONTACTS} className={ADD_CLS}>
        <IconPlus size={ICON_SM} /> Add contact
      </button>
      {editing?.kind === 'add' && (
        <ContactDialog title="Add a contact" mode="single" onClose={close}
          onSave={v => save([...latest(), fromFormValues(v, crypto.randomUUID())])} />
      )}
      {editing?.kind === 'edit' && (
        <ContactDialog title={`Edit ${editing.contact.name}`} mode="single" initial={toFormValues(editing.contact)} onClose={close}
          onSave={v => save(replaceContact(latest(), fromFormValues(v, editing.contact.id)))}
          deleteLabel="Delete from every trip" onDelete={() => save(withoutContact(latest(), editing.contact.id))} />
      )}
    </section>
  )
}
