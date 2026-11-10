import { useState } from 'react'
import type { GearItem, GearItemInput, GearProduct } from '../../lib/gear'
import { useCatalogLookup, useCreateCatalogProduct, useCreateGearItem } from '../../hooks/useGear'
import { useUnitSystem } from '../../hooks/useUnitSystem'
import { extractApiError } from '../../lib/utils'
import { homemadeToInput, isSameProduct, mineToInput, prefillToValues, toNewProduct } from './gearForms.helpers'
import type { HomemadeValues, MineValues, NewProductValues } from './gearForms.schema'
import { useSaveError } from './useSaveError'

type NewStep = {
  kind: 'new'
  initial: NewProductValues
  fromAi: boolean
  lowConfidence: boolean
  /** Look-alikes already in the catalog. */
  duplicates: GearProduct[]
  /** The catalog already has exactly this brand + name — it can only be used, not added again. */
  exactMatch: boolean
  /** Already added to the catalog by an earlier try whose closet save failed. */
  created: GearProduct | null
}

export type AddGearStep =
  | { kind: 'search' }
  | { kind: 'existing'; product: GearProduct }
  | NewStep
  | { kind: 'homemade' }

const LOOKUP_FAILED = "The lookup didn't work — enter the details yourself."
const EXACT_DUPLICATE = "That's already in the catalog — use the existing entry."

const newStep = (initial: NewProductValues, extra: Partial<NewStep> = {}): NewStep =>
  ({ kind: 'new', initial, fromAi: false, lowConfidence: false, duplicates: [], exactMatch: false, created: null, ...extra })

const withSize = (variantId: string | undefined) => (variantId ? { variantId } : {})

/** Which step the dialog is on, and the ways to move between them. */
function useAddGearSteps(setError: (error: string | null) => void) {
  const sys = useUnitSystem()
  const [query, setQuery] = useState('')
  const [step, setStep] = useState<AddGearStep>({ kind: 'search' })
  const lookup = useCatalogLookup()

  function go(next: AddGearStep) {
    setError(null)
    setStep(next)
  }

  async function lookUp() {
    setError(null)
    try {
      const result = await lookup.mutateAsync(query.trim())
      const initial = prefillToValues(result.product, query, sys)
      go(newStep(initial, { fromAi: true, duplicates: result.duplicates, lowConfidence: result.confidence === 'low' }))
    } catch (err) {
      setError(extractApiError(err) ?? LOOKUP_FAILED)
    }
  }

  return {
    query, setQuery, step, setStep, lookUp, lookupPending: lookup.isPending,
    pick: (product: GearProduct) => go({ kind: 'existing', product }),
    enterManually: () => go(newStep(prefillToValues({}, query, sys))),
    startHomemade: () => go({ kind: 'homemade' }),
    back: () => go({ kind: 'search' }),
  }
}

/**
 * Adds a new product to the catalog, or returns null and shows what's already there.
 * Look-alikes the person has already been shown count as seen, so the next try says "mine's different".
 */
function useAddToCatalog(setStep: (step: AddGearStep) => void, setError: (error: string | null) => void) {
  const sys = useUnitSystem()
  const createProduct = useCreateCatalogProduct()

  async function addToCatalog(step: NewStep, values: NewProductValues): Promise<GearProduct | null> {
    const product = toNewProduct(values, sys)
    const result = await createProduct.mutateAsync({ product, allowNearDuplicates: step.duplicates.length > 0, fromAi: step.fromAi })
    if (result.created) {
      // Remembered so a failed closet save retries just that — adding the product again would 409.
      setStep({ ...step, created: result.product })
      return result.product
    }
    const exact = result.duplicates.find((d) => isSameProduct(d, product))
    if (exact) setError(EXACT_DUPLICATE)
    setStep({ ...step, duplicates: exact ? [exact] : result.duplicates, exactMatch: Boolean(exact) })
    return null
  }

  return { addToCatalog, adding: createProduct.isPending }
}

/** The search → (pick | AI lookup | manual | homemade) → save flow behind AddGearDialog. */
export function useAddGear(onDone: (item: GearItem) => void) {
  const sys = useUnitSystem()
  const { error, setError, run } = useSaveError()
  const steps = useAddGearSteps(setError)
  const { addToCatalog, adding } = useAddToCatalog(steps.setStep, setError)
  const createItem = useCreateGearItem()

  const save = async (input: GearItemInput) => onDone(await createItem.mutateAsync(input))

  const addNew = (values: NewProductValues) => run(async () => {
    const { step } = steps
    if (step.kind !== 'new') return
    const product = step.created ?? await addToCatalog(step, values)
    if (!product) return
    const variantId = product.variants.find((v) => v.label === values.variant.trim())?._id
    await save({ ...mineToInput(values, sys), productId: product._id, ...withSize(variantId) })
  })

  return {
    ...steps,
    error,
    saving: adding || createItem.isPending,
    addExisting: (product: GearProduct, values: MineValues) =>
      run(() => save({ ...mineToInput(values, sys), productId: product._id, ...withSize(values.variant || undefined) })),
    addHomemade: (values: HomemadeValues) => run(() => save(homemadeToInput(values, sys))),
    addNew,
  }
}
