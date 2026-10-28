import { useAuthStore } from '../../../../store/auth'
import type { StageBodyProps } from '../../types'
import { ShareDialog } from '../../../trip/ShareDialog'
import { PartnersMenu } from './PartnersMenu'
import { PartnersList } from './PartnersList'
import { ConfirmPartyRow } from './ConfirmPartyRow'
import { usePartnersCard } from './usePartnersCard'

type PartnersCardProps = {
  trip: StageBodyProps['trip']
  canEdit: boolean
  onNoPartners: () => void
  partyConfirmed?: boolean
  onConfirmParty?: () => void
}

export function PartnersCard({ trip, canEdit, onNoPartners, partyConfirmed = false, onConfirmParty }: PartnersCardProps) {
  const currentUserSub = useAuthStore((s) => s.user?.id)
  const card = usePartnersCard(trip, currentUserSub)

  return (
    <div className="bg-surface border border-border rounded-lg p-3.5">
      <div className="flex items-center justify-between mb-2.5">
        <span className="font-mono text-label tracking-[0.16em] uppercase text-text-dim">
          Partners ({card.allPartners.length})
        </span>
        {/* Only the owner can invite (POST /share is owner-only) */}
        <PartnersMenu
          show={card.isOwner}
          soloTrip={card.soloTrip}
          onAddPartner={() => card.setShareOpen(true)}
          onNoPartners={onNoPartners}
        />
      </div>

      <PartnersList
        partners={card.allPartners}
        isOwner={card.isOwner}
        onRemove={card.removePartner}
      />

      {canEdit && onConfirmParty && (
        <ConfirmPartyRow partyConfirmed={partyConfirmed} onConfirmParty={onConfirmParty} />
      )}

      {card.shareOpen && trip && <ShareDialog trip={trip} onClose={() => card.setShareOpen(false)} />}
    </div>
  )
}
