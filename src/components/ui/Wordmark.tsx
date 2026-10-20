/**
 * Wordmark — the LarchBound brand text.
 *
 * "Larch" carries a pine → gold gradient (needles turning in fall); "Bound"
 * sits in snow white. The `rail` variant is the vertical LRCH/BND abbreviation
 * for the nav rail, with the same colouring.
 */

const FULL = { first: 'Larch', second: 'Bound' }
const SHORT = { first: 'LRCH', second: 'BND' }

interface WordmarkProps {
  /** `full` = "LarchBound"; `rail` = vertical "LRCHBND" */
  variant?: 'full' | 'rail'
  /** Sizing / positioning classes from the caller (font size lives here) */
  className?: string
}

export function Wordmark({ variant = 'full', className = '' }: WordmarkProps) {
  const isRail = variant === 'rail'
  const { first, second } = isRail ? SHORT : FULL
  // In vertical-lr the text runs top → bottom, so the gradient follows it with `to-b`
  const gradientDir = isRail ? 'bg-linear-to-b' : 'bg-linear-to-r'
  const layout = isRail
    ? '[writing-mode:vertical-lr] rotate-180 tracking-[0.22em]'
    : 'tracking-[0.02em]'

  return (
    <span
      className={`font-brand font-extrabold select-none whitespace-nowrap ${layout} ${className}`}
      role="img"
      aria-label="LarchBound"
    >
      <span className={`${gradientDir} from-pine to-amber bg-clip-text text-transparent`}>
        {first}
      </span>
      <span className="text-text">{second}</span>
    </span>
  )
}
