import { Link } from '@tanstack/react-router'
import type { AppNotification } from '../../types'
import { initials } from '../../lib/utils'
import { relativeTime } from '../../lib/dates'

function messageFor(n: AppNotification): string {
  switch (n.type) {
    case 'trip_share_invite':
      return `${n.fromName} invited you to collaborate on a trip`
    case 'invite_accepted':
      return `${n.fromName} accepted your invite`
    case 'invite_declined':
      return `${n.fromName} declined your invite`
    case 'gear_suggestion':
      return `${n.fromName} suggested a catalog correction`
    case 'gear_unverified':
      return `${n.count ?? 'Some'} catalog ${n.count === 1 ? 'product' : 'products'} to verify`
  }
}

const isGearReview = (n: AppNotification) => n.type === 'gear_suggestion' || n.type === 'gear_unverified'

/** The line under the message: the trip, the product, or who added the latest one. */
function detailFor(n: AppNotification): string | undefined {
  if (n.type === 'gear_suggestion') return n.subject
  if (n.type === 'gear_unverified') return `Latest from ${n.fromName}`
  return n.tripTitle
}

/** A suggestion opens its product's review; the running count opens the catalog filtered to what needs review. */
function reviewLink(n: AppNotification) {
  return n.type === 'gear_suggestion' && n.productId
    ? { tab: 'catalog' as const, product: n.productId }
    : { tab: 'catalog' as const, status: 'review' as const }
}

function NotificationText({ notification: n, onNavigate }: { notification: AppNotification; onNavigate: () => void }) {
  return (
    <>
      <p className="font-sans text-fine text-text leading-snug">
        {messageFor(n)}
      </p>
      <p className="font-mono text-label text-text-dim mt-0.5 truncate">
        {detailFor(n)}
      </p>
      <p className="font-mono text-label text-text-dim mt-0.5">
        {/* The running count is updated in place, so it's as old as its latest product. */}
        {relativeTime(n.type === 'gear_unverified' ? n.updatedAt : n.createdAt)}
      </p>
      {isGearReview(n) && (
        <Link to="/gear" search={reviewLink(n)} onClick={onNavigate} aria-label={n.type === 'gear_suggestion' ? `Review ${n.subject}` : 'Review catalog products'} className="inline-block mt-1 font-mono text-label tracking-widest uppercase text-amber hover:text-amber-hover">
          Open review →
        </Link>
      )}
    </>
  )
}

interface NotificationItemProps {
  notification: AppNotification
  onAccept: () => void
  onDecline: () => void
  onDismiss: () => void
  /** Called when the notice's link leaves the panel. */
  onNavigate: () => void
  accepting: boolean
  declining: boolean
}

export function NotificationItem(props: NotificationItemProps) {
  const { notification: n, onAccept, onDecline, onDismiss, onNavigate, accepting, declining } = props
  const isPending = n.type === 'trip_share_invite' && n.status === 'pending'
  const isUnread = !n.read && n.status !== 'pending'

  return (
    <div
      className={`px-4 py-3 border-b border-border last:border-0 transition-colors duration-100 ${
        isUnread ? 'bg-amber-dim' : ''
      }`}
    >
      <div className="flex items-start gap-2.5 mb-1.5">
        <div
          className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center font-mono text-label font-bold mt-[1px]"
          style={{ background: 'var(--amber-dim)', color: 'var(--amber)' }}
        >
          {initials(n.fromName)}
        </div>
        <div className="min-w-0 flex-1">
          <NotificationText notification={n} onNavigate={onNavigate} />
        </div>
        {!isPending && (
          <button
            onClick={onDismiss}
            className="text-text-dim hover:text-amber shrink-0 leading-none text-body-sm mt-[1px] transition-colors duration-100"
            title="Dismiss"
            aria-label="Dismiss"
          >
            ×
          </button>
        )}
      </div>

      {isPending && (
        <div className="flex gap-2 pl-[34px]">
          <button
            onClick={onAccept}
            disabled={accepting || declining}
            className="btn btn-sm btn-primary"
          >
            {accepting ? '…' : 'Accept'}
          </button>
          <button
            onClick={onDecline}
            disabled={accepting || declining}
            className="btn btn-sm btn-ghost"
            style={{ color: 'var(--text-dim)' }}
          >
            {declining ? '…' : 'Decline'}
          </button>
        </div>
      )}

      {n.type === 'trip_share_invite' && n.status !== 'pending' && (
        <p className="pl-[34px] font-mono text-label" style={{
          color: n.status === 'accepted' ? 'var(--pine)' : 'var(--text-dim)'
        }}>
          {n.status === 'accepted' ? '✓ Accepted' : 'Declined'}
        </p>
      )}
    </div>
  )
}