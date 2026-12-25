import type { ReactNode } from 'react'
import type { EmergencyContact } from '../../lib/contacts'
import { initials } from '../../lib/utils'
import { telHref } from '../../lib/contacts'

interface Props {
  contact: EmergencyContact
  /** e.g. "usual" / "this trip". */
  tag?: string
  /** Row actions, shown on hover or focus. */
  actions?: ReactNode
  dimmed?: boolean
}

const CHECK_IN_AVATAR = 'bg-amber-dim border-amber-border text-amber'
const PLAIN_AVATAR = 'bg-surface-2 border-border text-text-mid'

export function ContactRow({ contact, tag, actions, dimmed }: Props) {
  return (
    <div className={`group flex items-center gap-3 py-2 border-b border-border last:border-b-0 ${dimmed ? 'opacity-60' : ''}`}>
      <span className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 font-mono text-label ${contact.expectsCheckIn ? CHECK_IN_AVATAR : PLAIN_AVATAR}`}>
        {initials(contact.name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-body-sm text-text truncate">{contact.name}</div>
        <div className="font-mono text-label text-text-dim truncate">
          {[contact.relationship, contact.expectsCheckIn ? 'expects a check-in' : null].filter(Boolean).join(' · ') || '\u00a0'}
        </div>
      </div>
      <a href={telHref(contact.phone)} className="font-mono text-fine text-text-mid hover:text-amber shrink-0">{contact.phone}</a>
      {tag && <span className="font-mono text-label text-text-dim w-16 text-right shrink-0">{tag}</span>}
      {actions && <div className="flex items-center gap-2 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">{actions}</div>}
    </div>
  )
}
