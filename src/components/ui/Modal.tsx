import type { ReactNode, MouseEvent } from 'react'
import { useEscapeToClose } from './useEscapeToClose'

interface Props {
  children: ReactNode
  /** The dialog's accessible name — usually its visible title. */
  label: string
  panelClassName: string
  backdropClassName?: string
  zIndexClassName?: string
  onClose?: () => void
}

const DEFAULT_BACKDROP = 'bg-black/70'
const DEFAULT_Z_INDEX = 'z-50'

export function Modal({
  children,
  label,
  panelClassName,
  backdropClassName = DEFAULT_BACKDROP,
  zIndexClassName = DEFAULT_Z_INDEX,
  onClose,
}: Props) {
  // Escape does what clicking the backdrop does, so a dialog that can't close yet ignores both.
  useEscapeToClose(onClose)
  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} flex items-center justify-center ${backdropClassName}`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={panelClassName}
        onClick={(e: MouseEvent) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}
