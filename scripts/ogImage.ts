/**
 * The 1200×630 link-preview image (og:image): the hero wordmark — Larch-L
 * glyph + "archBound" in Bitter — over a dusk mountain range in the
 * AuthLayout palette, with a one-line tagline.
 */

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import {
  BRAND_COLORS,
  CROWN_BOTTOM_Y,
  CROWN_TOP_Y,
  GLYPH_CROWN_PATHS,
  GLYPH_HEIGHT,
  GLYPH_STEM_PATH,
  GLYPH_VIEWBOX,
  GLYPH_WIDTH,
} from '../src/components/ui/brandMark.geometry.ts'
import { woffToTtf } from './woffToTtf.ts'

const WIDTH = 1200
const HEIGHT = 630

const FONTSOURCE = new URL('../node_modules/@fontsource/', import.meta.url)
const FONTS = {
  brand: { family: 'Bitter', woff: 'bitter/files/bitter-latin-800-normal.woff' },
  body: { family: 'Karla', woff: 'karla/files/karla-latin-400-normal.woff' },
}

const WORDMARK = { size: 128, baseline: 300, rest: 'arch', second: 'Bound' }
/** Glyph height relative to font size — matches `h-[0.9em]` in Wordmark.tsx */
const GLYPH_EM = 0.9
const TAGLINE = { text: 'Plan, track and journal your backcountry trips.', size: 34, y: 372 }

/** Scene colours — mirror the --scene-* tokens in src/index.css */
const SCENE = {
  skyTop: '#0a0d16',
  skyHorizon: '#1a2232',
  far: '#34465f',
  mid: '#1f2b3e',
  near: '#111817',
  larchGold: '#c8892a',
  larchGreen: '#3b7655',
  textMid: '#95a2b3',
  text: '#e6ebf1',
}

const FAR_RANGE = '0,520 90,470 160,500 250,440 330,485 420,425 500,470 600,410 690,465 770,430 860,480 950,420 1040,470 1120,445 1200,480 1200,630 0,630'
/** Snowline zig-zags between these depths so the caps don't end in a ruler-straight edge */
const SNOWLINE = { y: 458, jitter: 9, step: 30 }
const MID_RANGE = '0,545 120,515 230,540 340,505 470,535 590,510 720,540 850,500 980,530 1100,512 1200,530 1200,630 0,630'
const NEAR_RIDGE = '0,590 150,572 300,584 450,566 600,580 750,568 900,582 1050,565 1200,578 1200,630 0,630'
/** [x, baseY, height] for the near-ridge larches; alternating gold / green */
const LARCHES = [[70, 584, 34], [118, 580, 24], [372, 578, 40], [418, 575, 26], [800, 574, 30], [846, 576, 42], [1080, 570, 36], [1128, 574, 22]]

function fontFile(woffPath: string, dir: string): string {
  const out = join(dir, basename(woffPath, '.woff') + '.ttf')
  writeFileSync(out, woffToTtf(readFileSync(new URL(woffPath, FONTSOURCE))))
  return out
}

function snowlinePoints(): string {
  const { y, jitter, step } = SNOWLINE
  const zigzag = Array.from({ length: WIDTH / step + 1 }, (_, i) => `${WIDTH - i * step},${y + (i % 2 ? jitter : -jitter)}`)
  return [`0,0 ${WIDTH},0`, ...zigzag].join(' ')
}

function larchesSvg(): string {
  return LARCHES.map(([x, base, h], i) => {
    const fill = i % 2 === 0 ? SCENE.larchGold : SCENE.larchGreen
    return `<path d="M${x - h * 0.28},${base} L${x},${base - h} L${x + h * 0.28},${base} Z" fill="${fill}"/>`
  }).join('')
}

function sceneSvg(): string {
  return `
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SCENE.skyTop}"/><stop offset="0.75" stop-color="${SCENE.skyHorizon}"/></linearGradient>
<radialGradient id="glow" cx="600" cy="500" r="560" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND_COLORS.amber}" stop-opacity="0.32"/><stop offset="1" stop-color="${BRAND_COLORS.amber}" stop-opacity="0"/></radialGradient>
<clipPath id="snow"><polygon points="${snowlinePoints()}"/></clipPath>
</defs>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>
<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>
<polygon points="${FAR_RANGE}" fill="${SCENE.far}"/>
<polygon points="${FAR_RANGE}" fill="${BRAND_COLORS.snow}" clip-path="url(#snow)"/>
<polygon points="${MID_RANGE}" fill="${SCENE.mid}"/>
<polygon points="${NEAR_RIDGE}" fill="${SCENE.near}"/>
${larchesSvg()}`
}

function textRun(x: number, text: string, fill: string): string {
  const { size, baseline } = WORDMARK
  return `<text x="${x}" y="${baseline}" font-family="${FONTS.brand.family}" font-weight="800" font-size="${size}" letter-spacing="${size * 0.02}" fill="${fill}">${text}</text>`
}

/** Advance width of a wordmark run, measured by rendering it alone. */
function measure(text: string, fontFiles: string[]): number {
  const probe = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${textRun(0, text, '#000')}</svg>`
  const bbox = new Resvg(probe, { font: { fontFiles, loadSystemFonts: false } }).getBBox()
  if (!bbox) throw new Error(`Could not measure "${text}" — font failed to load`)
  return bbox.x + bbox.width
}

function wordmarkSvg(fontFiles: string[]): string {
  const glyphH = WORDMARK.size * GLYPH_EM
  const glyphW = (glyphH * GLYPH_WIDTH) / GLYPH_HEIGHT
  const restW = measure(WORDMARK.rest, fontFiles)
  const startX = (WIDTH - glyphW - restW - measure(WORDMARK.second, fontFiles)) / 2
  const crown = GLYPH_CROWN_PATHS.map((d) => `<path d="${d}"/>`).join('')
  return `
<svg x="${startX}" y="${WORDMARK.baseline - glyphH}" width="${glyphW}" height="${glyphH}" viewBox="${GLYPH_VIEWBOX}">
<path d="${GLYPH_STEM_PATH}" fill="${BRAND_COLORS.pine}"/><g fill="url(#crown)">${crown}</g>
</svg>
${textRun(startX + glyphW, WORDMARK.rest, 'url(#larch)')}
${textRun(startX + glyphW + restW, WORDMARK.second, SCENE.text)}
<text x="${WIDTH / 2}" y="${TAGLINE.y}" text-anchor="middle" font-family="${FONTS.body.family}" font-size="${TAGLINE.size}" fill="${SCENE.textMid}">${TAGLINE.text}</text>`
}

export function renderOgImage(): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'larchbound-og-'))
  const fontFiles = [fontFile(FONTS.brand.woff, dir), fontFile(FONTS.body.woff, dir)]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
<defs>
<linearGradient id="crown" x1="0" y1="${CROWN_TOP_Y}" x2="0" y2="${CROWN_BOTTOM_Y}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${BRAND_COLORS.amber}"/><stop offset="1" stop-color="${BRAND_COLORS.pine}"/></linearGradient>
<linearGradient id="larch" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${BRAND_COLORS.pine}"/><stop offset="1" stop-color="${BRAND_COLORS.amber}"/></linearGradient>
${sceneSvg()}
${wordmarkSvg(fontFiles)}
</svg>`
  return new Resvg(svg, { font: { fontFiles, loadSystemFonts: false } }).render().asPng()
}
