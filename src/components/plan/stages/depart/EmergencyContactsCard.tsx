import { useState } from 'react'
import { IconPlus, ICON_SM } from '../../../icons'
import { ContactRow } from '../../../contacts/ContactRow'
import { ContactDialog } from '../../../contacts/ContactDialog'
import { toFormValues } from '../../../contacts/contactForm.schema'
import type { ShownContact } from '../../../contacts/contacts.helpers'
import type { useTripContacts } from './useTripContacts'
import { ContactRowActions } from './ContactRowActions'
import { HiddenContacts } from './HiddenContacts'

type TripContacts = ReturnType<typeof useTripContacts>
type Editing = { kind: 'add' } | { kind: 'edit'; contact: ShownContact } | null

const SCOPE_TAG = { usual: 'usual', trip: 'this trip' } as const
const ADD_CLS = 'inline-flex items-center gap-1.5 py-1 bg-transparent border-none cursor-pointer font-heading text-label font-bold tracking-[0.08em] uppercase text-text-dim hover:text-amber transition-colors disabled:opacity-40 disabled:cursor-not-allowed'

function EditDialog({ editing, contacts, onClose }: { editing: Editing; contacts: TripContacts; onClose: () => void }) {
  const { actions } = contacts
  if (!editing) return null
  if (editing.kind === 'add') {
    return <ContactDialog title="Add a contact" mode="add-to-trip" everyTripDefault={!contacts.hasUsual} onSave={actions.add} onClose={onClose} />
  }
  const { contact } = editing
  return contact.scope === 'usual'
    ? <ContactDialog title={`Edit ${contact.name}`} mode="every-or-trip" initial={toFormValues(contact)}
        onSave={(v, choice) => actions.editUsual(contact.id, v, choice)}
        deleteLabel="Delete from every trip" onDelete={() => actions.deleteUsual(contact.id)} onClose={onClose} />
    : <ContactDialog title={`Edit ${contact.name}`} mode="single" initial={toFormValues(contact)}
        onSave={v => actions.editTrip(contact.id, v)}
        deleteLabel="Remove" onDelete={() => actions.removeTrip(contact.id)} onClose={onClose} />
}

/** The caller's own contacts for this trip — personal, so viewers keep theirs too and partners never see them. */
export function EmergencyContactsCard({ contacts }: { contacts: TripContacts }) {
  const [editing, setEditing] = useState<Editing>(null)
  const { shown, hidden, loading, failed, canAdd, actions } = contacts
  return (
    <section aria-label="Emergency contacts" className="bg-surface border border-border rounded-lg p-4">
      <div className="flex items-baseline gap-2 mb-1">
        <h2 className="font-mono text-label tracking-[0.16em] uppercase text-text-dim font-normal">Emergency contacts</h2>
        <span className="ml-auto font-mono text-label text-text-dim">only you see these</span>
      </div>
      {loading && <p className="text-body-sm text-text-dim py-1.5">Loading…</p>}
      {!loading && shown.length === 0 && (
        <p className="text-body-sm text-text-dim py-1.5">Who should know where you are? Contacts you add here can follow you onto every trip.</p>
      )}
      {shown.map(c => (
        <ContactRow key={`${c.scope}-${c.id}`} contact={c} tag={SCOPE_TAG[c.scope]} actions={
          <ContactRowActions contact={c} onEdit={() => setEditing({ kind: 'edit', contact: c })}
            onLeaveOff={() => actions.leaveOff(c.id)} onMakeUsual={() => actions.makeUsual(c.id)} />
        } />
      ))}
      {failed && <p role="alert" className="font-mono text-label text-red mt-1">Couldn't save a contact change. Showing what was saved.</p>}
      <div className="flex items-center gap-4 mt-1.5">
        <button type="button" onClick={() => setEditing({ kind: 'add' })} disabled={loading || !canAdd} className={ADD_CLS}>
          <IconPlus size={ICON_SM} /> Add contact
        </button>
        <HiddenContacts contacts={hidden} onAddBack={actions.addBack} />
      </div>
      <EditDialog editing={editing} contacts={contacts} onClose={() => setEditing(null)} />
    </section>
  )
}
