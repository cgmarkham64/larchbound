import { useState } from 'react'
import type { GearSuggestion } from '../../../lib/gearReview'
import { relativeTime } from '../../../lib/dates'
import { useApproveSuggestion, useRejectSuggestion } from '../../../hooks/useGearReview'
import { useUnitSystem } from '../../../hooks/useUnitSystem'
import { IconGearCategory, ICON_LG } from '../../icons'
import { SaveErrorAlert } from '../SaveErrorAlert'
import { useSaveError } from '../useSaveError'
import { GEAR_INPUT_CLS } from '../gear.constants'
import { describeChanges } from './review.helpers'
import { REVIEW_CARD_CLS, REVIEW_META_CLS } from './review.constants'

function ChangeTable({ suggestion }: { suggestion: GearSuggestion }) {
  const sys = useUnitSystem()
  const lines = describeChanges(suggestion.product, suggestion.changes, sys)
  return (
    <table className="w-full text-body-sm">
      <tbody>
        {lines.map((l, i) => (
          <tr key={`${l.field}-${i}`} className="border-t border-border first:border-0 align-top">
            <th scope="row" className="py-1.5 pr-3 text-left font-normal text-text-mid w-24">{l.field}</th>
            <td className={`py-1.5 pr-3 text-text-dim break-words ${l.added ? 'italic' : 'line-through decoration-text-dim/60'}`}>{l.from}</td>
            <td className="py-1.5 text-text break-words">{l.to}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Reject asks for an optional reason first. */
function RejectForm({ busy, onReject, onCancel }: { busy: boolean; onReject: (note: string) => void; onCancel: () => void }) {
  const [note, setNote] = useState('')
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-body-sm text-text-mid">
        Why not? <span className="sr-only">(optional)</span>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional — e.g. the maker lists 938 g" className={GEAR_INPUT_CLS} autoFocus />
      </label>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => onReject(note)}>{busy ? 'Rejecting…' : 'Reject'}</button>
      </div>
    </div>
  )
}

// One suggested correction: what it changes, why, and approve / reject.
export function SuggestionCard({ suggestion }: { suggestion: GearSuggestion }) {
  const { product } = suggestion
  const approve = useApproveSuggestion()
  const reject = useRejectSuggestion()
  const { error, run } = useSaveError()
  const [rejecting, setRejecting] = useState(false)
  const busy = approve.isPending || reject.isPending
  const label = product ? `${product.brand} ${product.name}` : 'A product no longer in the catalog'

  return (
    <article aria-label={`Suggestion for ${label}`} className={REVIEW_CARD_CLS}>
      <header className="flex items-start gap-3">
        {product && <span className="text-amber mt-0.5"><IconGearCategory category={product.category} size={ICON_LG} /></span>}
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-body">{label}</h3>
          <p className={REVIEW_META_CLS}>
            {suggestion.suggestedBy ?? 'Someone'} · {relativeTime(suggestion.createdAt)}
            {product?.status === 'unverified' && ' · product unverified'}
          </p>
        </div>
      </header>
      <ChangeTable suggestion={suggestion} />
      {suggestion.note && <blockquote className="border-l-2 border-amber pl-3 text-body-sm text-text-mid italic">“{suggestion.note}”</blockquote>}
      <SaveErrorAlert error={error} />
      {rejecting
        ? <RejectForm busy={busy} onCancel={() => setRejecting(false)} onReject={(note) => run(() => reject.mutateAsync({ id: suggestion._id, note }))} />
        : (
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setRejecting(true)}>Reject…</button>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy || !product} onClick={() => run(() => approve.mutateAsync(suggestion._id))}>
              {approve.isPending ? 'Approving…' : 'Approve'}
            </button>
          </div>
        )}
    </article>
  )
}
