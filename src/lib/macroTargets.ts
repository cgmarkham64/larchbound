import type { MacroTargets } from '../types/auth'

// A trip's Food stage stores only the macro targets set for that trip. Every
// other target follows the person's account defaults, so changing a default
// updates trips that never chose their own.

export type MacroKey = keyof MacroTargets

/** Calories, then the macros in nutrition-label order. Every macro list in the app follows this. */
export const MACRO_KEYS: readonly MacroKey[] = ['calories', 'fat', 'carbs', 'protein']

export type GramMacroKey = Exclude<MacroKey, 'calories'>

export const GRAM_MACRO_KEYS: readonly GramMacroKey[] = MACRO_KEYS.filter((key): key is GramMacroKey => key !== 'calories')

export const MACRO_LABELS: Record<MacroKey, string> = {
  calories: 'Calories', protein: 'Protein', fat: 'Fat', carbs: 'Carbs',
}

export const MACRO_PLACEHOLDERS: Record<MacroKey, string> = {
  calories: 'e.g. 3,800', protein: 'Optional', fat: 'Optional', carbs: 'Optional',
}

const clean = (value: string | undefined) => (value ?? '').trim()

/** A trip value that's set and differs from the default — anything else follows the default. */
export function isOverridden(key: MacroKey, overrides: MacroTargets | undefined, defaults: MacroTargets | undefined): boolean {
  const own = clean(overrides?.[key])
  return own !== '' && own !== clean(defaults?.[key])
}

/** The targets a trip plans against: its own where set, the account defaults otherwise. */
export function effectiveTargets(overrides: MacroTargets | undefined, defaults: MacroTargets | undefined): Record<MacroKey, string> {
  const value = (key: MacroKey) => clean(overrides?.[key]) !== '' ? overrides?.[key] ?? '' : defaults?.[key] ?? ''
  return { calories: value('calories'), protein: value('protein'), fat: value('fat'), carbs: value('carbs') }
}

/** Only the targets that really are the trip's own — blanks and copies of a default are dropped. */
export function tripOverrides(targets: MacroTargets | undefined, defaults: MacroTargets | undefined): MacroTargets {
  return Object.fromEntries(
    MACRO_KEYS.filter(key => isOverridden(key, targets, defaults)).map(key => [key, targets?.[key]]),
  )
}

/** Keys whose account default differs between two saves. */
export function changedMacroKeys(before: MacroTargets | undefined, after: MacroTargets | undefined): MacroKey[] {
  return MACRO_KEYS.filter(key => clean(before?.[key]) !== clean(after?.[key]))
}
