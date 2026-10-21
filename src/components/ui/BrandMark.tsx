/**
 * BrandMark — the LarchBound "Larch L" mark.
 *
 * `tile` is the app icon (Slate tile, snow-white L) used in the nav rail;
 * `glyph` is the bare L that stands in for the first letter of the hero
 * Wordmark. Geometry lives in brandMark.geometry.ts, shared with the icon
 * generator script (`npm run icons`).
 */

import { useId } from 'react'
import {
  BRAND_COLORS,
  CROWN_BOTTOM_Y,
  CROWN_TOP_Y,
  GLYPH_CROWN_PATHS,
  GLYPH_SCALE_DEFAULT,
  GLYPH_STEM_PATH,
  GLYPH_VIEWBOX,
  TILE_GLOW,
  TILE_RADIUS,
  TILE_SIZE,
  TILE_VIEWBOX,
  glyphPlacement,
} from './brandMark.geometry'

interface BrandMarkProps {
  /** `tile` = full app-icon tile; `glyph` = bare L for inline use */
  variant?: 'tile' | 'glyph'
  /** Sizing / positioning classes from the caller */
  className?: string
}

export function BrandMark({ variant = 'tile', className = '' }: BrandMarkProps) {
  const id = useId()
  const crownId = `${id}-crown`

  if (variant === 'glyph') {
    return (
      <svg viewBox={GLYPH_VIEWBOX} className={className} aria-hidden="true">
        <defs>
          <CrownGradient id={crownId} />
        </defs>
        <Glyph crownId={crownId} stemColor={BRAND_COLORS.pine} />
      </svg>
    )
  }

  const tileId = `${id}-tile`
  const glowId = `${id}-glow`
  return (
    <svg viewBox={TILE_VIEWBOX} className={className} aria-hidden="true">
      <defs>
        <CrownGradient id={crownId} />
        <linearGradient id={tileId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRAND_COLORS.tileTop} />
          <stop offset="1" stopColor={BRAND_COLORS.tileBottom} />
        </linearGradient>
        <radialGradient id={glowId} cx={TILE_GLOW.cx} cy={TILE_GLOW.cy} r={TILE_GLOW.r} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={BRAND_COLORS.amber} stopOpacity={TILE_GLOW.opacity} />
          <stop offset="1" stopColor={BRAND_COLORS.amber} stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={TILE_SIZE} height={TILE_SIZE} rx={TILE_RADIUS} fill={`url(#${tileId})`} />
      <rect width={TILE_SIZE} height={TILE_SIZE} rx={TILE_RADIUS} fill={`url(#${glowId})`} />
      <svg viewBox={GLYPH_VIEWBOX} {...glyphPlacement(GLYPH_SCALE_DEFAULT)}>
        <Glyph crownId={crownId} stemColor={BRAND_COLORS.snow} />
      </svg>
    </svg>
  )
}

/** Gold at the tip → pine at the base, in glyph coordinates. */
function CrownGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1={CROWN_TOP_Y} x2="0" y2={CROWN_BOTTOM_Y} gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor={BRAND_COLORS.amber} />
      <stop offset="1" stopColor={BRAND_COLORS.pine} />
    </linearGradient>
  )
}

function Glyph({ crownId, stemColor }: { crownId: string; stemColor: string }) {
  return (
    <>
      <path d={GLYPH_STEM_PATH} fill={stemColor} />
      <g fill={`url(#${crownId})`}>
        {GLYPH_CROWN_PATHS.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </>
  )
}
