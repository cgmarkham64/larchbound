import { initials, roleLabel } from '../../../../lib/utils'
import { IconX, ICON_XS } from '../../../icons'
import type { PartnerEntry } from './partnersCard.types'

interface PartnersListProps {
  partners: PartnerEntry[]
  isOwner: boolean
  onRemove: (sub: string) => void
}

export function PartnersList({ partners, isOwner, onRemove }: PartnersListProps) {
  if (partners.length === 0) {
    return <p className="font-mono text-label text-text-dim italic">No partners yet.</p>
  }

  return (
    <>
      {partners.map((p, i) => (
        <div key={p.sub} className={`flex items-center gap-2.5 py-2 ${i < partners.length - 1 ? 'border-b border-border' : ''}`}>
          <span className="w-6.5 h-6.5 rounded-full bg-surface-2 border border-border-mid flex items-center justify-center font-heading text-caption font-extrabold text-amber shrink-0">
            {initials(p.name)}
          </span>
          <span className="text-fine font-semibold text-text truncate flex-1 min-w-0">{p.name}</span>
          {p.pending && (
            <span className="font-mono text-label tracking-[0.12em] text-amber shrink-0">PENDING</span>
          )}
          <span className="font-mono text-label text-text-dim shrink-0">
            {p.role === 'owner' ? 'Owner' : roleLabel(p.role)}
          </span>
          {isOwner && p.role !== 'owner' && (
            <button
              onClick={() => onRemove(p.sub)}
              title={p.pending ? 'Cancel invite' : 'Remove partner'}
              className="p-1 rounded text-text-dim hover:text-red hover:bg-surface-2 transition-colors cursor-pointer bg-transparent border-none shrink-0"
            >
              <IconX size={ICON_XS} />
            </button>
          )}
        </div>
      ))}
    </>
  )
}
