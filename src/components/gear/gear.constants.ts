import type { GearCategory, GearUse } from '../../types'

export const GEAR_CATEGORY_LABELS: Record<GearCategory, string> = {
  pack: 'Pack',
  shelter: 'Shelter',
  sleep: 'Sleep',
  kitchen: 'Kitchen',
  water: 'Water',
  'food-storage': 'Food storage',
  clothing: 'Clothing',
  footwear: 'Footwear',
  traction: 'Traction',
  poles: 'Poles',
  navigation: 'Navigation',
  electronics: 'Electronics',
  'first-aid': 'First aid',
  hygiene: 'Hygiene',
  tools: 'Tools & repair',
  other: 'Other',
}

export const GEAR_USE_LABELS: Record<GearUse, string> = {
  carried: 'Carried',
  worn: 'Worn',
  consumable: 'Consumable',
}

export const SHOW_FILTERS = [
  { id: 'all', label: 'Everything' },
  { id: 'modified', label: 'Modified by me' },
  { id: 'worn', label: 'Worn' },
  { id: 'consumable', label: 'Consumables' },
  { id: 'unverified', label: 'Unverified in catalog' },
  { id: 'retired', label: 'Retired' },
] as const

export type ShowFilter = (typeof SHOW_FILTERS)[number]['id']

export const SORT_ORDERS = [
  { id: 'heaviest', label: 'Heaviest first' },
  { id: 'name', label: 'Name' },
  { id: 'recent', label: 'Recently added' },
] as const

export type SortOrder = (typeof SORT_ORDERS)[number]['id']

export const CLOSET_VIEWS = [
  { id: 'cards', label: 'Cards' },
  { id: 'table', label: 'Table' },
] as const

export type ClosetViewMode = (typeof CLOSET_VIEWS)[number]['id']

/** localStorage key for the closet's last-used view. */
export const CLOSET_VIEW_STORAGE_KEY = 'larchbound-closet-view'

/** The category chip that shows every category, grouped. */
export const ALL_CATEGORIES = 'all'

export type CategoryFilter = GearCategory | typeof ALL_CATEGORIES

/** Shared text input look for the gear forms. */
export const GEAR_INPUT_CLS = 'w-full px-3 py-2 border border-border focus:border-border-mid rounded-sm text-body-sm bg-surface-2 text-text outline-none transition-[border-color] duration-[140ms] placeholder:text-text-dim'

/** The gear input look for a select, leaving room for its arrow. */
export const GEAR_SELECT_CLS = `${GEAR_INPUT_CLS} pr-8`

/** A select in a toolbar row (Show, Sort, Status, Category). */
export const TOOLBAR_SELECT_CLS = 'min-h-10 pl-2.5 pr-8 rounded-md border border-border bg-surface text-text text-body-sm'

export const GEAR_LABEL_CLS = 'flex flex-col gap-1 text-body-sm text-text-mid'

// Mirror the server's limits in server/src/utils/gearConstants.ts.
export const MAX_LOADOUT_QTY = 99
/** Mirrors server gearConstants.ts: the most water carried at once, set in WATER_STEP_LITERS steps. */
export const MAX_WATER_LITERS = 8
export const WATER_STEP_LITERS = 0.5
export const DEFAULT_WATER_LITERS = 2
export const WATER_GRAMS_PER_LITER = 1000
/** The −/+ buttons of a quantity stepper. */
export const STEP_CLS = 'w-7 h-7 flex items-center justify-center border-none bg-transparent text-text-mid hover:text-text cursor-pointer disabled:opacity-40 disabled:cursor-default'
export const MAX_LOADOUT_NAME_LENGTH = 80
export const MAX_LOADOUT_DESCRIPTION_LENGTH = 500

/** A field's validation message. */
export const GEAR_ERROR_CLS = 'text-caption text-red'
