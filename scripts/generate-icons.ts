/**
 * Generates the favicon, app icons and link-preview image from the BrandMark geometry.
 *
 *   npm run icons
 *
 * Writes into public/ (and the Keycloak theme's favicon). Re-run after any
 * change to src/components/ui/brandMark.geometry.ts and commit the output.
 */

import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import {
  BRAND_COLORS,
  CROWN_BOTTOM_Y,
  CROWN_TOP_Y,
  GLYPH_CROWN_PATHS,
  GLYPH_SCALE_DEFAULT,
  GLYPH_SCALE_MASKABLE,
  GLYPH_STEM_PATH,
  GLYPH_VIEWBOX,
  TILE_GLOW,
  TILE_RADIUS,
  TILE_SIZE,
  TILE_VIEWBOX,
  glyphPlacement,
} from '../src/components/ui/brandMark.geometry.ts'
import { renderOgImage } from './ogImage.ts'

const PUBLIC_DIR = new URL('../public/', import.meta.url)
const KEYCLOAK_IMG_DIR = new URL('../keycloak-themes/larchbound/login/resources/img/', import.meta.url)

interface TileOptions {
  /** Corner radius; 0 for icons the OS masks itself (iOS, Android maskable) */
  radius: number
  glyphScale: number
}

interface PngOutput extends TileOptions {
  file: string
  size: number
}

const ROUNDED: TileOptions = { radius: TILE_RADIUS, glyphScale: GLYPH_SCALE_DEFAULT }
const SQUARE: TileOptions = { radius: 0, glyphScale: GLYPH_SCALE_DEFAULT }
const MASKABLE: TileOptions = { radius: 0, glyphScale: GLYPH_SCALE_MASKABLE }

const PNG_OUTPUTS: PngOutput[] = [
  { file: 'apple-touch-icon.png', size: 180, ...SQUARE },
  { file: 'icon-192.png', size: 192, ...ROUNDED },
  { file: 'icon-512.png', size: 512, ...ROUNDED },
  { file: 'icon-maskable-512.png', size: 512, ...MASKABLE },
]

function tileSvg({ radius, glyphScale }: TileOptions): string {
  const { x, y, width, height } = glyphPlacement(glyphScale)
  const crown = GLYPH_CROWN_PATHS.map((d) => `<path d="${d}"/>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${TILE_VIEWBOX}">
<defs>
<linearGradient id="tile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${BRAND_COLORS.tileTop}"/><stop offset="1" stop-color="${BRAND_COLORS.tileBottom}"/></linearGradient>
<radialGradient id="glow" cx="${TILE_GLOW.cx}" cy="${TILE_GLOW.cy}" r="${TILE_GLOW.r}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND_COLORS.amber}" stop-opacity="${TILE_GLOW.opacity}"/><stop offset="1" stop-color="${BRAND_COLORS.amber}" stop-opacity="0"/></radialGradient>
<linearGradient id="crown" x1="0" y1="${CROWN_TOP_Y}" x2="0" y2="${CROWN_BOTTOM_Y}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND_COLORS.amber}"/><stop offset="1" stop-color="${BRAND_COLORS.pine}"/></linearGradient>
</defs>
<rect width="${TILE_SIZE}" height="${TILE_SIZE}" rx="${radius}" fill="url(#tile)"/>
<rect width="${TILE_SIZE}" height="${TILE_SIZE}" rx="${radius}" fill="url(#glow)"/>
<svg viewBox="${GLYPH_VIEWBOX}" x="${x}" y="${y}" width="${width}" height="${height}">
<path d="${GLYPH_STEM_PATH}" fill="${BRAND_COLORS.snow}"/>
<g fill="url(#crown)">${crown}</g>
</svg>
</svg>
`
}

function writePng({ file, size, ...tile }: PngOutput) {
  const png = new Resvg(tileSvg(tile), { fitTo: { mode: 'width', value: size } }).render().asPng()
  writeFileSync(new URL(file, PUBLIC_DIR), png)
  console.log(`  public/${file} (${size}×${size})`)
}

function main() {
  const faviconUrl = new URL('favicon.svg', PUBLIC_DIR)
  writeFileSync(faviconUrl, tileSvg(ROUNDED))
  console.log('  public/favicon.svg')
  PNG_OUTPUTS.forEach(writePng)
  writeFileSync(new URL('og-image.png', PUBLIC_DIR), renderOgImage())
  console.log('  public/og-image.png (1200×630)')

  mkdirSync(KEYCLOAK_IMG_DIR, { recursive: true })
  copyFileSync(faviconUrl, new URL('favicon.svg', KEYCLOAK_IMG_DIR))
  console.log('  keycloak-themes/larchbound/login/resources/img/favicon.svg')
}

main()
