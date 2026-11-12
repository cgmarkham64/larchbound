import { Modal } from '../ui/Modal'

interface Props {
  title: string
  body: React.ReactNode
  confirmLabel: string
  pendingLabel: string
  isPending: boolean
  /** Holds the confirm button back, e.g. until a choice is made. */
  confirmDisabled?: boolean
  /** Why the last confirm failed; shown above the buttons. */
  error?: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ title, body, confirmLabel, pendingLabel, isPending, confirmDisabled = false, error, onConfirm, onClose }: Props) {
  return (
    // No closing mid-request: the caller's follow-up (navigating away from a deleted trip) still has to run.
    <Modal label={title} onClose={isPending ? undefined : onClose} panelClassName="bg-surface border border-border rounded-lg w-full max-w-[360px] mx-4 p-6">
      <h2 className="font-heading text-base font-bold text-text mb-2">{title}</h2>
      <div className="mb-6">{body}</div>
      {error && <p role="alert" className="font-mono text-caption text-red -mt-3 mb-4">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button onClick={onClose} disabled={isPending} className="btn btn-ghost">
          Cancel
        </button>
        <button onClick={onConfirm} disabled={isPending || confirmDisabled} className="btn btn-danger">
          {isPending ? pendingLabel : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
