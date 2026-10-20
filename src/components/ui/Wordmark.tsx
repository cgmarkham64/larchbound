/**
 * Wordmark — the LarchBound brand text.
 *
 * "Larch" carries a pine → gold gradient (needles turning in fall); "Bound"
 * sits in snow white over a thin ridgeline stroke. The `rail` variant is the
 * vertical LRCH/BND abbreviation for the nav rail, same colouring, no stroke.
 */

const RIDGE_VIEWBOX = '0 0 100 10'
const RIDGE_POINTS = '0,8 12,5 20,7 34,1 46,6 56,3 70,8 82,2 100,7'
const RIDGE_STROKE_PX = 1.5

const FULL = { first: 'Larch', second: 'Bound' }
const SHORT = { first: 'LRCH', second: 'BND' }

interface WordmarkProps {
  /** `full` = "LarchBound" with ridge stroke; `rail` = vertical "LRCHBND", no stroke */
  variant?: 'full' | 'rail'
  /** Sizing / positioning classes from the caller (font size lives here) */
  className?: string
}

function RidgeStroke() {
  return (
    <svg
      viewBox={RIDGE_VIEWBOX}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="absolute left-0 top-[calc(100%-0.12em)] w-full h-[0.22em] opacity-60 overflow-visible"
    >
      <polyline
        points={RIDGE_POINTS}
        fill="none"
        stroke="currentColor"
        strokeWidth={RIDGE_STROKE_PX}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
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
      <span className="relative inline-block text-text">
        {second}
        {!isRail && <RidgeStroke />}
      </span>
    </span>
  )
}
