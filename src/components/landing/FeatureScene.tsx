import type { ReactNode } from 'react'
import type { FeatureSceneKind } from './landing.constants'

// Small landscape vignettes for the landing page's Plan → Pack → Go → Remember rows,
// drawn in the same flat style as the AuthLayout scenery (Scenery.tsx) and reusing its
// scene-* classes. Each scene is a different time of day, so these extra sky tones
// aren't --scene-* tokens; they only live here.
const VIEW_W = 560
const VIEW_H = 360
const SKY = {
  dawnHorizon: '#3a3340',
  dayTop: '#1b3550',
  dayHorizon: '#5a7894',
  duskHorizon: '#3b2f35',
  tentShadow: '#7a521a',
} as const

const LABELS: Record<FeatureSceneKind, string> = {
  plan: 'A dawn ridge with a dashed route winding past water and camp pins',
  pack: 'A glowing tent among larches under a night sky',
  go: 'A dotted trail climbing a ridge to a summit flag in morning light',
  remember: 'Mountains reflected in a still alpine lake at dusk',
}

const SCENES: Record<FeatureSceneKind, () => ReactNode> = {
  plan: PlanScene,
  pack: PackScene,
  go: GoScene,
  remember: RememberScene,
}

export function FeatureScene({ kind }: { kind: FeatureSceneKind }) {
  const Scene = SCENES[kind]
  return (
    <svg
      role="img"
      aria-label={`Illustration: ${LABELS[kind]}`}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="block w-full h-auto"
    >
      <Scene />
    </svg>
  )
}

function PlanScene() {
  return (
    <>
      <defs>
        <linearGradient id="landing-plan-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="scene-sky-horizon" />
          <stop offset="1" stopColor={SKY.dawnHorizon} />
        </linearGradient>
      </defs>
      <rect width={VIEW_W} height={VIEW_H} fill="url(#landing-plan-sky)" />
      <circle cx="430" cy="210" r="46" className="fill-amber" opacity="0.18" />
      <polygon className="scene-far" points="0,210 60,170 110,190 170,130 220,170 280,150 340,180 400,120 460,160 520,140 560,160 560,360 0,360" />
      <polygon className="scene-snow" points="170,130 158,146 172,142 182,148 192,140 Z M400,120 388,138 402,132 414,138 Z" />
      <polygon className="scene-mid" points="0,260 80,232 150,250 230,222 310,246 390,226 470,248 560,230 560,360 0,360" />
      <g fill="none" className="stroke-sky" strokeOpacity="0.22">
        <path d="M40,320 C120,300 200,330 280,310 S440,300 520,320" />
        <path d="M60,296 C140,276 220,304 300,286 S440,276 510,292" />
        <path d="M90,274 C170,256 240,280 320,264 S430,256 490,268" />
      </g>
      <polygon className="scene-near" points="0,330 140,318 280,326 420,314 560,322 560,360 0,360" />
      <path d="M60,338 C120,300 150,290 190,276 S250,250 300,262 S380,230 420,206" fill="none" className="stroke-amber" strokeWidth="3" strokeDasharray="7 7" strokeLinecap="round" />
      <g transform="translate(190,276)">
        <circle r="11" className="fill-bg stroke-sky" strokeWidth="2" />
        <path d="M0,-5 C3,-1 4,1 4,3 A4,4 0 0 1 -4,3 C-4,1 -3,-1 0,-5 Z" className="fill-sky" />
      </g>
      <g transform="translate(300,262)">
        <circle r="11" className="fill-bg stroke-amber" strokeWidth="2" />
        <path d="M-5,4 L0,-5 L5,4 Z" fill="none" className="stroke-amber" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <g transform="translate(420,206)">
        <circle r="12" className="fill-amber" />
        <path d="M-5,4 L-1,-3 L1,0 L3,-2 L6,4 Z" className="fill-bg" />
      </g>
      <circle cx="60" cy="338" r="6" className="fill-text" />
    </>
  )
}

function PackScene() {
  return (
    <>
      <defs>
        <radialGradient id="landing-pack-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" className="scene-glow" stopOpacity="0.45" />
          <stop offset="1" className="scene-glow" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={VIEW_W} height={VIEW_H} className="fill-(--scene-sky-top)" />
      <g opacity="0.65">
        <g className="scene-snow">
          <circle cx="60" cy="50" r="1.3" />
          <circle cx="140" cy="90" r="1" />
          <circle cx="230" cy="40" r="1.2" />
          <circle cx="330" cy="76" r="0.9" />
          <circle cx="470" cy="36" r="1.2" />
          <circle cx="520" cy="110" r="1" />
          <circle cx="400" cy="120" r="0.8" />
          <circle cx="30" cy="140" r="0.9" />
        </g>
      </g>
      <circle cx="440" cy="70" r="20" className="scene-snow" />
      <circle cx="450" cy="64" r="18" className="fill-(--scene-sky-top)" />
      <polygon className="scene-mid" points="0,220 90,180 160,204 250,166 330,198 420,170 500,196 560,180 560,360 0,360" />
      <polygon className="scene-near" points="0,280 140,266 280,276 420,262 560,272 560,360 0,360" />
      <circle cx="280" cy="268" r="110" fill="url(#landing-pack-glow)" />
      <path d="M210,300 L280,214 L350,300 Z" className="scene-larch-gold" />
      <path d="M280,214 L268,300 L292,300 Z" className="fill-amber" />
      <path d="M280,214 L280,300" stroke={SKY.tentShadow} strokeWidth="1.5" />
      <g className="scene-larch-gold">
        <path d="M96,290 L106,246 L116,290 Z" />
        <path d="M440,288 L452,236 L464,288 Z" />
      </g>
      <g className="scene-larch-green">
        <path d="M70,296 L82,250 L94,296 Z" />
        <path d="M124,292 L132,258 L140,292 Z" />
        <path d="M470,292 L480,252 L490,292 Z" />
        <path d="M410,294 L418,262 L426,294 Z" />
      </g>
      <polygon className="scene-ground" points="0,310 280,300 560,308 560,360 0,360" />
    </>
  )
}

function GoScene() {
  return (
    <>
      <defs>
        <linearGradient id="landing-go-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={SKY.dayTop} />
          <stop offset="1" stopColor={SKY.dayHorizon} />
        </linearGradient>
      </defs>
      <rect width={VIEW_W} height={VIEW_H} fill="url(#landing-go-sky)" />
      <circle cx="110" cy="80" r="26" className="fill-amber" opacity="0.85" />
      <polygon className="scene-far" points="0,230 70,190 130,210 200,150 250,176 330,90 400,160 470,130 560,180 560,360 0,360" />
      <polygon className="scene-snow" points="330,90 312,116 328,110 340,120 352,110 Z" />
      <polygon className="scene-mid" points="0,290 100,260 190,276 290,244 380,268 470,250 560,262 560,360 0,360" />
      <path d="M40,330 C110,320 150,296 200,280 S260,230 300,170 S320,118 330,96" fill="none" className="stroke-text" strokeWidth="3" strokeDasharray="1 9" strokeLinecap="round" />
      <path d="M330,96 L330,70" className="stroke-text" strokeWidth="2" />
      <path d="M330,70 L346,76 L330,82 Z" className="fill-amber" />
      <g transform="translate(250,236)" className="fill-bg">
        <circle cy="-16" r="4" />
        <path d="M-4,-11 L4,-11 L5,2 L2,2 L1,12 L-2,12 L-3,2 L-5,2 Z" />
        <rect x="-9" y="-10" width="6" height="10" rx="2" />
      </g>
      <polygon className="scene-near" points="0,330 140,320 280,330 420,318 560,326 560,360 0,360" />
    </>
  )
}

const LAKE_Y = 200
/** The reflection is flipped about the waterline and squashed to fit the lake */
const REFLECTION_SQUASH = 0.7

function RememberScene() {
  return (
    <>
      <defs>
        <linearGradient id="landing-remember-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="scene-sky-top" />
          <stop offset="1" stopColor={SKY.duskHorizon} />
        </linearGradient>
        <linearGradient id="landing-remember-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="scene-lake-top" />
          <stop offset="1" className="scene-lake-deep" />
        </linearGradient>
        <g id="landing-remember-ranges">
          <polygon className="scene-far" points="0,190 80,140 130,160 200,96 260,150 330,110 400,150 470,120 560,170 560,200 0,200" />
          <polygon className="scene-snow" points="200,96 186,118 202,112 214,120 224,112 Z M470,120 460,134 472,130 482,136 Z" />
          <polygon className="scene-near" points="0,196 60,186 120,192 200,180 280,190 360,182 440,190 560,184 560,200 0,200" />
          <g className="scene-larch-gold">
            <path d="M60,192 L64,176 L68,192 Z" />
            <path d="M300,192 L305,170 L310,192 Z" />
            <path d="M470,190 L474,174 L478,190 Z" />
          </g>
          <g className="scene-larch-green">
            <path d="M74,192 L78,180 L82,192 Z" />
            <path d="M316,192 L320,178 L324,192 Z" />
          </g>
        </g>
      </defs>
      <rect width={VIEW_W} height={LAKE_Y} fill="url(#landing-remember-sky)" />
      <use href="#landing-remember-ranges" />
      <rect y={LAKE_Y} width={VIEW_W} height={VIEW_H - LAKE_Y} fill="url(#landing-remember-lake)" />
      <g className="scene-reflection">
        <use href="#landing-remember-ranges" transform={`matrix(1 0 0 ${-REFLECTION_SQUASH} 0 ${LAKE_Y * (1 + REFLECTION_SQUASH)})`} />
      </g>
      <rect y={LAKE_Y} width={VIEW_W} height={VIEW_H - LAKE_Y} className="scene-ground" opacity="0.35" />
      <path d="M80,230 H200 M300,226 H460 M140,256 H260 M360,262 H500 M60,290 H160" className="scene-shimmer" />
    </>
  )
}
