import { useState } from 'react'
import type { EmergencyContact } from '../../../../lib/contacts'
import { ContactRow } from '../../../contacts/ContactRow'

const LINK_CLS = 'bg-transparent border-none p-0 cursor-pointer font-mono text-label text-text-dim hover:text-amber transition-colors'

/** "2 left off this trip · show", opening to the usual contacts this trip leaves off, each with "Add back". */
export function HiddenContacts({ contacts, onAddBack }: { contacts: EmergencyContact[]; onAddBack: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  if (contacts.length === 0) return null
  return (
    <div>
      <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open} className={LINK_CLS}>
        {contacts.length} left off this trip · {open ? 'hide' : 'show'}
      </button>
      {open && contacts.map(c => (
        <ContactRow
          key={c.id}
          contact={c}
          dimmed
          actions={<button type="button" onClick={() => onAddBack(c.id)} aria-label={`Add ${c.name} back`} className={LINK_CLS}>Add back</button>}
        />
      ))}
    </div>
  )
}
