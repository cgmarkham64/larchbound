import type { GroupItem } from '../../lib/planGear'
import type { Trip } from '../../types'
import type { StoredFood } from '../../lib/planFood'
import type { MacroTargets } from '../../types/auth'
import type { StageChecklists } from './stageChecklists'

export type StageId = 'route' | 'weather' | 'permits' | 'food' | 'gear' | 'depart' | 'journal'

export interface Stage {
  id: StageId
  n: string
  label: string
  sub: string
  done: number
  total: number
  blocked?: boolean
  blockedReason?: string
  /** Shown in the wizard with a placeholder, and left out of the trip's progress. */
}

export type StageState = 'done' | 'progress' | 'idle' | 'blocked'

export type PlanView = 'overview' | 'stage'

// ─── Permit types (shared between PermitsStage and PlanData) ──────────────────

export type PermitTypeName =
  | 'lottery' | 'reservation' | 'walkup' | 'selfissue'
  | 'zonenights' | 'hut' | 'parking' | 'fishing' | 'vehicle'

export type ZoneStatus = 'available' | 'limited' | 'sold_out'

export type SourceTier = 'official' | 'partner' | 'community'

export interface PermitLink {
  url:         string
  title:       string
  description: string
  tier?:       SourceTier
}

// ─── Per-stage plan data — used to seed state from an existing plan ───────────

export interface PlanRouteData {
  segments: {
    n: number; name: string; mi: number; gain: number; notes: string; path?: [number, number][]
    water?: 'reliable' | 'caches' | 'dry'
    exposure?: 'low' | 'med' | 'high' | 'extreme'
    hard?: boolean
    wakeTime?: string
    onTrailTime?: string
    campByTime?: string
  }[]
  sourceFiles: { name: string; meta: string }[]
  checklist: { text: string; done: boolean }[]
}

export interface PlanPermitEntry {
  id: string
  type: PermitTypeName
  name: string
  agency: string
  why: string
  fields: Record<string, string>
  party: number
  zones?: { night: number; zone: string; status: ZoneStatus }[]
  url?: string
  zoneId?: string
  confidence?: 'high' | 'medium' | 'low'
  criticalDates?: PlanCriticalDate[]
  /** Set when this permit was created from route/zone-geometry detection rather than AI web lookup or manual entry. */
  autoDetected?: boolean
  /** Boundary/closure/gear caveats surfaced by zone-geometry detection — shown until the user dismisses/edits. */
  zoneWarnings?: string[]
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snacks'

export interface MealItem {
  id: string
  name: string
  kcal: number
  proteinG: number
  fatG: number
  carbsG: number
  weightOz: number
  qty?: number
  lookupNote?: string
}

export interface PlanMealEntry {
  n: number
  items: Record<MealSlot, MealItem[]>
}

export interface ResupplyStop {
  id: string
  name: string
  resupplyDay: string
  shipBy: string
  daysInBox: string
  holdAddress: string
  status: 'unconfirmed' | 'shipped'
}

// ─── Plan metadata — shown in StageRail / StageHeader ────────────────────────

export interface PlanMeta {
  title: string
  location: string
  dateRange: string
  miles: number | null
  elevGainFt: number | null
  days: number
  weight: string
}

/** One of Depart's own "before you leave" items — the party's, or one person's own. */
export interface DepartItem {
  id: string
  text: string
  done: boolean
  /** Party items only: who ticked it, stamped by the server. */
  doneBySub?: string
}

// Emergency contacts are personal (UserProfile + PlanDepart), never part of the shared plan.
export interface PlanDepartData {
  /** Notes the whole party shares. */
  notes?: string
  /** The party's checklist; absent until first edited, when the defaults are shown. Each person's own is in PlanDepart. */
  items?: DepartItem[]
}

// ─── Weather stage persistence types ─────────────────────────────────────────

export interface WeatherForecastDay {
  date: string
  highF: number
  lowF: number
  precipPct: number
  conditionCode: number
  conditionLabel: string
  windMph: number
  windDir: string
}

export interface PlanWeatherData {
  historicalReviewed: boolean
  forecastChecked: boolean
  sunriseReviewed?: boolean
  gearAdjusted: boolean
  departureRisk: 'low' | 'moderate' | 'high' | null
  departureFactors?: Array<{ date: string; label: string; severity: 'moderate' | 'high'; kind?: 'cold' | 'precip' | 'wind' }>
  notes: string
  cachedCoords?:   { lat: number; lng: number; fetchedAt: string; forLocation: string }
  cachedClimate?:  { avgHighF: number; avgLowF: number; precipPct: number; snowLikely: boolean; fetchedAt: string; forLocation: string }
  cachedForecast?: { days: WeatherForecastDay[]; elevationFt: number | null; fetchedAt: string; forLocation: string }
}

// ─── PlanData — top-level shape passed from PlanWizard to each stage ──────────

export interface PlanCriticalDate {
  id:      string
  dateMs:  number
  hasTime: boolean
  label:   string
  tone:    'amber' | 'sky' | 'pine'
  source:  'manual' | 'permit'
}

export interface PlanData {
  route?: PlanRouteData
  weather?: PlanWeatherData
  permits?: {
    permits:         PlanPermitEntry[]
    permitFree:      boolean
    partyConfirmed?: boolean
    backupPlanned?:  boolean
    links?:          PermitLink[]
    lastScanned?:    string
    criticalDates?:  PlanCriticalDate[]
    /** ISO timestamp of the last route/zone-geometry auto-detection pass — shown as "last checked". */
    zoneDetectedAt?: string
    /** Signature of the camp nights last checked — re-runs detection when the route changes instead of only once ever. */
    zoneDetectedSignature?: string
  }
  /** Food facts shared by the whole party. Each person's meals live in MyFoodData. */
  food?: {
    /** Whether this trip needs a bear canister — the specific model is chosen in the Gear stage. */
    bearCanNeed?: 'required' | 'recommended' | 'not_needed'
  }
  /** The party's group gear. Each person's own pack lives in their PlanGear (/api/trips/:id/gear). */
  gear?: {
    groupItems: GroupItem[]
    /** Ticked on a risky departure. Trips ticked before the Gear rebuild have it on `weather` instead. */
    gearAdjusted?: boolean
  }
  depart?: PlanDepartData
}

/**
 * The signed-in person's own Food stage for a trip — stored per user via
 * /api/trips/:id/food, never shared with collaborators.
 */
export interface MyFoodData {
  meals: PlanMealEntry[]
  mealsLocked: boolean
  resupplyStops: ResupplyStop[]
  /** Only the targets set for this trip — the rest follow the account defaults (src/lib/macroTargets.ts). */
  targets: MacroTargets
}

// ─── StageBodyProps ───────────────────────────────────────────────────────────

export interface StageBodyProps {
  onJump: (id: string) => void
  plan?: PlanData
  onChange?: (patch: Partial<PlanData>) => void
  onProgress?: (done: number, total: number) => void
  /** Every stage's checklist, derived from saved data — Depart lists what's left in the earlier ones. */
  checklists?: StageChecklists
  tripStatus?: string
  trip?: Trip
  canEdit?: boolean
  /** Journal writes are owner-only, even for edit-role collaborators. */
  isOwner?: boolean
  onEditTrip?: () => void
  /** The caller's own food (null until they save any); Food stage only. */
  myFood?: StoredFood | null
  onMyFoodChange?: (food: MyFoodData) => void
}