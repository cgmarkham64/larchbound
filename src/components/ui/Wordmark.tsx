/**
 * Wordmark — the LarchBound brand text.
 *
 * "Larch" carries a pine → gold gradient (needles turning in fall); "Bound"
 * sits in snow white. The `hero` variant swaps the "L" for the BrandMark
 * glyph — only use it at large sizes (≳24px), where the crown still reads as
 * a tree. The nav rail shows the BrandMark tile on its own.
 */

import { BrandMark } from './BrandMark'

const FIRST = 'Larch'
const SECOND = 'Bound'
/** "Larch" minus the L that the glyph replaces */
const HERO_FIRST = FIRST.slice(1)

interface WordmarkProps {
  /** `full` = "LarchBound"; `hero` = glyph L + "archBound" */
  variant?: 'full' | 'hero'
  /** Sizing / positioning classes from the caller (font size lives here) */
  className?: string
}

export function Wordmark({ variant = 'full', className = '' }: WordmarkProps) {
  const isHero = variant === 'hero'

  return (
    <span
      className={`font-brand font-extrabold select-none whitespace-nowrap tracking-[0.02em] ${className}`}
      role="img"
      aria-label="LarchBound"
    >
      {isHero && <BrandMark variant="glyph" className="inline-block h-[0.9em] w-auto align-baseline" />}
      <span className="bg-linear-to-r from-pine to-amber bg-clip-text text-transparent">
        {isHero ? HERO_FIRST : FIRST}
      </span>
      <span className="text-text">{SECOND}</span>
    </span>
  )
}
