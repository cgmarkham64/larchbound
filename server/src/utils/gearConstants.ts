// Gear categories. The client draws an icon per category (its default art when an
// item has no photo), so nothing else may be stored. Mirror in src/types/index.ts —
// it still has the pre-rebuild list until the Gear UI lands (rebuild phase 2).
export const GEAR_CATEGORIES = [
  'pack', 'shelter', 'sleep', 'kitchen', 'water', 'food-storage',
  'clothing', 'footwear', 'traction', 'poles', 'navigation', 'electronics',
  'first-aid', 'hygiene', 'tools', 'other',
] as const

export type GearCategory = (typeof GEAR_CATEGORIES)[number]

/** How an owned item usually travels: carried counts toward base weight; worn and consumable don't. */
export const GEAR_USES = ['carried', 'worn', 'consumable'] as const

export type GearUse = (typeof GEAR_USES)[number]

/** Food-storage only — hard-sided canisters vs soft bear bags (some areas accept only hard-sided). */
export const SIDEDNESS = ['hard', 'soft'] as const

export type Sidedness = (typeof SIDEDNESS)[number]

export const PRODUCT_STATUSES = ['unverified', 'verified'] as const
/** How sure an AI lookup or check is that it found the right product. */
export const AI_CONFIDENCES = ['high', 'medium', 'low'] as const
export type AiConfidence = (typeof AI_CONFIDENCES)[number]
export const PRODUCT_SOURCES = ['user', 'ai'] as const
export const SUGGESTION_STATUSES = ['pending', 'approved', 'rejected'] as const

export type ProductStatus = (typeof PRODUCT_STATUSES)[number]
export type ProductSource = (typeof PRODUCT_SOURCES)[number]
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number]

export const MAX_PRODUCT_NAME_LENGTH = 120
export const MAX_BRAND_LENGTH = 80
export const MAX_LINK_LENGTH = 500
export const MAX_VARIANTS = 12
export const MAX_VARIANT_LABEL_LENGTH = 40
export const MAX_WEIGHT_GRAMS = 50_000
export const MAX_VOLUME_LITERS = 150
/** The most water someone can say they'll carry at once, in steps of WATER_STEP_LITERS. */
export const MAX_WATER_LITERS = 8
export const WATER_STEP_LITERS = 0.5
/** What a pack carries until its owner says otherwise — also for packs saved before water was tracked. */
export const DEFAULT_WATER_LITERS = 2
export const WATER_GRAMS_PER_LITER = 1000
export const MAX_NOTE_LENGTH = 2000
export const MAX_COLOR_LENGTH = 40
export const MAX_LOADOUT_NAME_LENGTH = 80
export const MAX_LOADOUT_DESCRIPTION_LENGTH = 500
export const MAX_LOADOUT_QTY = 99
export const MAX_LOADOUT_ITEMS = 300
export const MAX_GROUP_ITEMS = 100
/** A group item's id is made by the client (a UUID), so the list can be edited before it's saved. */
export const MAX_GROUP_ITEM_ID_LENGTH = 64

function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return (options as readonly unknown[]).includes(value)
}

export const isGearCategory = (value: unknown): value is GearCategory => isOneOf(GEAR_CATEGORIES, value)
export const isGearUse = (value: unknown): value is GearUse => isOneOf(GEAR_USES, value)
export const isSidedness = (value: unknown): value is Sidedness => isOneOf(SIDEDNESS, value)
export const isProductStatus = (value: unknown): value is ProductStatus => isOneOf(PRODUCT_STATUSES, value)
export const isSuggestionStatus =(value: unknown): value is SuggestionStatus => isOneOf(SUGGESTION_STATUSES, value)
