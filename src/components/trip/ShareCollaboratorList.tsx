import { useState } from 'react'
import { useUnshareTrip } from '../../hooks/useTrips'
import { initials, roleLabel } from '../../lib/utils'
import type { Collaborator } from './shareDialog.types'

interface ShareCollaboratorListProps {
  tripId: string
  collaborators: Collaborator[]
  onRemove: (sub: string) => void
  /** Puts a collaborator back at their old position after a failed remove. */
  onRestore: (collaborator: Collaborator, index: number) => void
}

function removeFailedMessage(c: Collaborator) {
  return c.pending ? `Couldn't cancel the invite to ${c.name}. Try again.` : `Couldn't remove ${c.name}. Try again.`
}

export function ShareCollaboratorList({ tripId, collaborators, onRemove, onRestore }: ShareCollaboratorListProps) {
  const unshare = useUnshareTrip()
  const [error, setError] = useState<string | null>(null)

  // Removed from the list straight away; put back if the server refuses, so the
  // list never shows someone as gone who still has access.
  function handleRemove(c: Collaborator, index: number) {
    setError(null)
    onRemove(c.sub)
    unshare.mutate({ tripId, collaboratorSub: c.sub }, {
      onError: () => {
        onRestore(c, index)
        setError(removeFailedMessage(c))
      },
    })
  }

  return (
    <div className="px-5 pt-4 pb-3 border-b border-border">
      <div className="font-mono text-label tracking-[0.12em] uppercase text-text-dim mb-3">
        People with access
      </div>
      {collaborators.length === 0 ? (
        <p className="font-mono text-caption text-text-dim italic">No collaborators yet</p>
      ) : (
        <div className="flex flex-col gap-1">
          {collaborators.map((c, index) => (
            <div key={c.sub} className="flex items-center gap-2.5 py-1">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 font-mono text-label font-bold"
                style={{ background: 'var(--amber-dim)', color: 'var(--amber)' }}
              >
                {initials(c.name)}
              </div>
              <span className="flex-1 font-sans text-body text-text">{c.name}</span>
              {c.pending && (
                <span className="font-mono text-label tracking-[0.12em] text-amber">PENDING</span>
              )}
              <span className="font-mono text-label text-text-dim mr-1">
                {roleLabel(c.role, c.pending)}
              </span>
              <button
                onClick={() => handleRemove(c, index)}
                className="font-mono text-label text-text-dim hover:text-red transition-colors duration-100"
                title={c.pending ? 'Cancel invite' : 'Remove access'}
              >
                {c.pending ? 'Cancel' : 'Remove'}
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p role="alert" className="font-mono text-caption mt-2 text-red">{error}</p>}
    </div>
  )
}
