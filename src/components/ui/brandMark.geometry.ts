/**
 * Geometry + colours for the LarchBound mark (the "Larch L").
 *
 * The trunk and ground line form the letter L; five drooping larch tiers make
 * the crown, covering ~75% of the letter's height and fading pine → gold
 * upward to match the "Larch" gradient in the wordmark.
 *
 * Shared by BrandMark.tsx (React) and scripts/generate-icons.ts / ogImage.ts
 * (favicon, PNG app icons, link preview), so they can never drift. Colours mirror the tokens in
 * src/index.css — the icon script runs outside the browser and can't read
 * CSS variables. The Keycloak theme (`larchbound.ftl`) holds a hand copy.
 */

export const BRAND_COLORS = {
  pine: '#448860', // original brand pine; --color-pine was lightened for text contrast, the mark keeps the deeper fill
  amber: '#f0a030', // --color-amber
  snow: '#e4ebf2', // --scene-snow
  tileTop: '#1f2836',
  tileBottom: '#0b0e13', // --color-bg
  text: '#e6ebf1', // --color-text
  textMid: '#95a2b3', // --color-text-mid
} as const

/**
 * Dusk mountain scenery used by the og-image. Mirrors the --scene-* tokens in
 * src/index.css (and the Keycloak theme CSS), which drive AuthLayout and TripHeroBackground.
 */
export const SCENE_COLORS = {
  skyTop: '#0a0d16', // --scene-sky-top
  skyHorizon: '#1a2232', // --scene-sky-horizon
  far: '#34465f', // --scene-far
  mid: '#1f2b3e', // --scene-mid
  near: '#111817', // --scene-near
  larchGold: '#c8892a', // --scene-larch-gold
  larchGreen: '#3b7655', // --scene-larch-green
} as const

// ── The L glyph ──────────────────────────────────────────────────────────────

export const GLYPH_WIDTH = 41
export const GLYPH_HEIGHT = 50
export const GLYPH_VIEWBOX = `0 0 ${GLYPH_WIDTH} ${GLYPH_HEIGHT}`

/**
 * Trunk + foot, weighted to match Bitter ExtraBold's L: stem ~171 font units
 * (Bitter: 174), foot ~126 (Bitter: 124), with Bitter's upturned end serif and
 * bottom-left slab.
 */
export const GLYPH_STEM_PATH = 'M12.25,8 H21.75 V43 H34.5 V37.5 H40 V50 H8.5 V45.2 L12.25,43.9 Z'

/** Crown tiers, bottom → top so each upper tier overlaps the one below. */
export const GLYPH_CROWN_PATHS = [
  'M17,27.5 L33,37.5 L17,33.7 L1,37.5 Z',
  'M17,19.5 L30.5,29.5 L17,25.7 L3.5,29.5 Z',
  'M17,12 L28,22 L17,18.2 L6,22 Z',
  'M17,5.5 L25.5,15 L17,11.4 L8.5,15 Z',
  'M17,0 L23,8.5 L17,5.3 L11,8.5 Z',
] as const

/** Vertical extent of the crown gradient (gold at the tip, pine at the base). */
export const CROWN_TOP_Y = 0
export const CROWN_BOTTOM_Y = 37.5

// ── The app-icon tile ────────────────────────────────────────────────────────

export const TILE_SIZE = 100
export const TILE_VIEWBOX = `0 0 ${TILE_SIZE} ${TILE_SIZE}`
/** Corner radius for the rounded tile (favicon, in-app); 0 for OS-masked icons. */
export const TILE_RADIUS = 22

/** Faint alpenglow in the top-right corner of the tile. */
export const TILE_GLOW = { cx: 82, cy: 10, r: 60, opacity: 0.16 } as const

/** Glyph height as a fraction of the tile — the rest is breathing room. */
export const GLYPH_SCALE_DEFAULT = 0.72
/** Maskable icons must keep content inside the central 80% circle. */
export const GLYPH_SCALE_MASKABLE = 0.56

/** Where the glyph sits in the tile for a given scale (centred, nudged up for optical balance). */
export function glyphPlacement(scale: number) {
  const height = TILE_SIZE * scale
  const width = (height * GLYPH_WIDTH) / GLYPH_HEIGHT
  const opticalLift = TILE_SIZE * 0.02
  return {
    x: (TILE_SIZE - width) / 2,
    y: (TILE_SIZE - height) / 2 - opticalLift,
    width,
    height,
  }
}
