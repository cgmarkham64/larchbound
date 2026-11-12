import type { MealItem, MealSlot } from '../../types'
import { fmtItemWeight, gToOz, ozToG, toDisplayItemWeight } from '../../../../lib/units'
import { GRAM_MACRO_KEYS, MACRO_LABELS, type GramMacroKey } from '../../../../lib/macroTargets'

export const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snacks']
export const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snacks: 'Snacks',
}

const ITEM_FIELD = { fat: 'fatG', carbs: 'carbsG', protein: 'proteinG' } as const satisfies Record<GramMacroKey, keyof MealItem>

type MacroKey = (typeof ITEM_FIELD)[GramMacroKey]

/** An item's macro fields, in the shared label order (fat, carbs, protein). */
export const MACRO_FIELDS: Array<{ key: MacroKey; label: string; abbr: string }> = GRAM_MACRO_KEYS.map(key => ({
  key: ITEM_FIELD[key], label: MACRO_LABELS[key].toLowerCase(), abbr: MACRO_LABELS[key][0],
}))

/** "12F · 40C · 9P" — the macros in label order. */
export function macroSummary(macros: Record<MacroKey, number>): string {
  return MACRO_FIELDS.map(f => `${macros[f.key]}${f.abbr}`).join(' · ')
}

export const INPUT_CLS = 'bg-surface border border-border rounded-sm px-1.5 py-1 font-mono text-fine text-text outline-none focus:border-border-mid transition-colors w-full'

export function blankItem(): MealItem {
  return { id: crypto.randomUUID(), name: '', kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, weightOz: 0 }
}

// The dialog works in whole grams, as nutrition labels do; items still store ounces.
export function ozToGramsText(oz: number): string {
  return oz === 0 ? '' : toDisplayItemWeight(ozToG(oz), 'metric')
}

/** A weight in ounces as whole grams, e.g. "1,134 g". */
export function fmtGrams(oz: number): string {
  return fmtItemWeight(ozToG(oz), 'metric')
}

export function gramsTextToOz(value: string): number {
  return gToOz(Number(value) || 0)
}

export function sumDayField(items: MealItem[], field: 'kcal' | 'weightOz' | 'proteinG' | 'fatG' | 'carbsG'): number {
  return items.reduce((sum, i) => sum + i[field] * (i.qty ?? 1), 0)
}
