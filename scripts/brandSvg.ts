/** SVG string fragments shared by the icon and og-image generators. */

import {
  BRAND_COLORS,
  CROWN_BOTTOM_Y,
  CROWN_TOP_Y,
  GLYPH_CROWN_PATHS,
  GLYPH_STEM_PATH,
} from '../src/components/ui/brandMark.geometry.ts'

/** Gold-tip → pine-base gradient for the crown tiers (mirrors CrownGradient in BrandMark.tsx). */
export function crownGradientSvg(id: string): string {
  return `<linearGradient id="${id}" x1="0" y1="${CROWN_TOP_Y}" x2="0" y2="${CROWN_BOTTOM_Y}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND_COLORS.amber}"/><stop offset="1" stop-color="${BRAND_COLORS.pine}"/></linearGradient>`
}

/** The L glyph's stem + crown, in GLYPH_VIEWBOX units; the crown fills from gradient `crownId`. */
export function glyphPathsSvg(stemColor: string, crownId: string): string {
  const crown = GLYPH_CROWN_PATHS.map((d) => `<path d="${d}"/>`).join('')
  return `<path d="${GLYPH_STEM_PATH}" fill="${stemColor}"/><g fill="url(#${crownId})">${crown}</g>`
}
