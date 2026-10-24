/**
 * The 1200×630 link-preview image (og:image): the hero wordmark — Larch-L
 * glyph + "archBound" in Bitter — over a dusk mountain range in the
 * AuthLayout palette, with the landing-page headline beneath it.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import {
  BRAND_COLORS,
  GLYPH_HEIGHT,
  GLYPH_VIEWBOX,
  GLYPH_WIDTH,
  SCENE_COLORS as SCENE,
} from '../src/components/ui/brandMark.geometry.ts'
import { crownGradientSvg, glyphPathsSvg } from './brandSvg.ts'
import { woffToTtf } from './woffToTtf.ts'

const WIDTH = 1200
const HEIGHT = 630

const FONTSOURCE = new URL('../node_modules/@fontsource/', import.meta.url)
const FONTS = {
  brand: { family: 'Bitter', woff: 'bitter/files/bitter-latin-800-normal.woff' },
  headline: { family: 'Syne', woff: 'syne/files/syne-latin-700-normal.woff' },
}

const WORDMARK = { size: 128, baseline: 236, rest: 'arch', second: 'Bound' }
/** Matches `tracking-[0.02em]` in Wordmark.tsx */
const LETTER_SPACING_EM = 0.02
/** Appended when measuring a run's advance so its right side bearing + trailing letter-spacing are counted */
const MEASURE_SENTINEL = 'I'
/** Glyph height relative to font size — matches `h-[0.9em]` in Wordmark.tsx */
const GLYPH_EM = 0.9
/** Mirrors the LandingPage hero <h1> — keep the two in step */
const HEADLINE = { lines: ['Plan the trip. Pack the bag.', 'Remember the miles.'], size: 44, firstBaseline: 322, lineHeight: 54 }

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
  return `<text x="${x}" y="${baseline}" font-family="${FONTS.brand.family}" font-weight="800" font-size="${size}" letter-spacing="${size * LETTER_SPACING_EM}" fill="${fill}">${text}</text>`
}

/** Right edge of a run's ink when rendered alone from x = 0. */
function inkRight(text: string, fontFiles: string[]): number {
  const probe = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">${textRun(0, text, '#000')}</svg>`
  const bbox = new Resvg(probe, { font: { fontFiles, loadSystemFonts: false } }).getBBox()
  if (!bbox) throw new Error(`Could not measure "${text}" — font failed to load`)
  return bbox.x + bbox.width
}

/**
 * Advance width of a run (where the next run starts), including the last
 * letter's side bearing and trailing letter-spacing — resvg only reports ink
 * bounds, so measure with a sentinel letter appended and subtract its own extent.
 */
function advance(text: string, fontFiles: string[]): number {
  return inkRight(text + MEASURE_SENTINEL, fontFiles) - inkRight(MEASURE_SENTINEL, fontFiles)
}

function wordmarkSvg(fontFiles: string[]): string {
  const glyphH = WORDMARK.size * GLYPH_EM
  const glyphW = (glyphH * GLYPH_WIDTH) / GLYPH_HEIGHT
  const restW = advance(WORDMARK.rest, fontFiles)
  // Centre on visible ink, so the last run's trailing spacing doesn't count
  const startX = (WIDTH - glyphW - restW - inkRight(WORDMARK.second, fontFiles)) / 2
  return `
<svg x="${startX}" y="${WORDMARK.baseline - glyphH}" width="${glyphW}" height="${glyphH}" viewBox="${GLYPH_VIEWBOX}">
${glyphPathsSvg(BRAND_COLORS.pine, 'crown')}
</svg>
${textRun(startX + glyphW, WORDMARK.rest, 'url(#larch)')}
${textRun(startX + glyphW + restW, WORDMARK.second, BRAND_COLORS.text)}`
}

function headlineSvg(): string {
  const { lines, size, firstBaseline, lineHeight } = HEADLINE
  return lines
    .map((line, i) => `<text x="${WIDTH / 2}" y="${firstBaseline + i * lineHeight}" text-anchor="middle" font-family="${FONTS.headline.family}" font-weight="700" font-size="${size}" fill="${BRAND_COLORS.text}">${line}</text>`)
    .join('\n')
}

export function renderOgImage(): Buffer {
  const dir = mkdtempSync(join(tmpdir(), 'larchbound-og-'))
  try {
    const fontFiles = [fontFile(FONTS.brand.woff, dir), fontFile(FONTS.headline.woff, dir)]
    return new Resvg(ogSvg(fontFiles), { font: { fontFiles, loadSystemFonts: false } }).render().asPng()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

function ogSvg(fontFiles: string[]): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
<defs>
${crownGradientSvg('crown')}
<linearGradient id="larch" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${BRAND_COLORS.pine}"/><stop offset="1" stop-color="${BRAND_COLORS.amber}"/></linearGradient>
${sceneSvg()}
${wordmarkSvg(fontFiles)}
${headlineSvg()}
</svg>`
}
