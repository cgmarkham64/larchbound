import { useRef, type ReactNode, type MouseEvent } from 'react'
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
  // A press inside the dialog released over the backdrop (e.g. drag-selecting
  // text in an input) still fires `click` on the backdrop, so only a press
  // that started on the backdrop itself closes the dialog.
  const pressedBackdrop = useRef(false)
  const onBackdrop = (e: MouseEvent) => e.target === e.currentTarget
  return (
    <div
      className={`fixed inset-0 ${zIndexClassName} flex items-center justify-center ${backdropClassName}`}
      onMouseDown={e => { pressedBackdrop.current = onBackdrop(e) }}
      onClick={e => {
        if (pressedBackdrop.current && onBackdrop(e)) onClose?.()
        pressedBackdrop.current = false
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={panelClassName}
      >
        {children}
      </div>
    </div>
  )
}
