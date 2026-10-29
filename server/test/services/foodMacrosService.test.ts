import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { textResponse } from '../anthropic'
import { lookupFoodMacros } from '../../src/services/foodMacrosService'

const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))

const fetchMock = vi.fn()

beforeEach(() => {
  create.mockReset()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('USDA_FDC_API_KEY', 'test-fdc-key')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

// Per-100 g values, as FDC reports them.
const PEANUT_BUTTER = {
  description: 'Peanut butter, smooth', brandOwner: 'Jif', servingSize: 32, servingSizeUnit: 'g',
  foodNutrients: [
    { nutrientId: 1008, value: 600 }, { nutrientId: 1003, value: 22 },
    { nutrientId: 1004, value: 50 }, { nutrientId: 1005, value: 22 },
  ],
}

function fdcResponds(body: unknown, status = 200) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }))
}

function queriedFor(): string | null {
  const url: unknown = fetchMock.mock.lastCall?.[0]
  return typeof url === 'string' ? new URL(url).searchParams.get('query') : null
}

describe('lookupFoodMacros', () => {
  it('searches FDC for the model\'s canonical name and scales each result to its serving', async () => {
    create.mockResolvedValue(textResponse('  Peanut butter, smooth  '))
    fdcResponds({ foods: [PEANUT_BUTTER] })

    const results = await lookupFoodMacros('pb')

    expect(queriedFor()).toBe('Peanut butter, smooth')
    expect(results).toEqual([{
      kcal: 192, proteinG: 7, fatG: 16, carbsG: 7, weightOz: 1.1,
      note: 'Peanut butter, smooth · Jif · 32g serving',
    }])
  })

  it('uses 100 g when the serving isn\'t given in grams', async () => {
    create.mockResolvedValue(textResponse('Peanut butter'))
    fdcResponds({ foods: [{ ...PEANUT_BUTTER, brandOwner: undefined, servingSize: 2, servingSizeUnit: 'tbsp' }] })

    const [result] = await lookupFoodMacros('pb')

    expect(result).toMatchObject({ kcal: 600, weightOz: 3.5, note: 'Peanut butter, smooth · 100g serving' })
  })

  it.each([
    ['fails', () => create.mockRejectedValue(new Error('overloaded'))],
    ['returns nothing', () => create.mockResolvedValue(textResponse(''))],
  ])('searches for the original name when the model %s', async (_case, arrange) => {
    arrange()
    fdcResponds({ foods: [PEANUT_BUTTER] })
    await lookupFoodMacros('trail mix')
    expect(queriedFor()).toBe('trail mix')
  })

  it('is a 503 without an FDC key, before any call', async () => {
    vi.stubEnv('USDA_FDC_API_KEY', '')
    await expect(lookupFoodMacros('pb')).rejects.toMatchObject({ status: 503 })
    expect(create).not.toHaveBeenCalled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('is a 502 when FDC errors, and a 404 when it finds nothing', async () => {
    create.mockResolvedValue(textResponse('Unobtainium'))
    fdcResponds({ error: 'down' }, 500)
    await expect(lookupFoodMacros('x')).rejects.toMatchObject({ status: 502 })

    fdcResponds({ foods: [] })
    await expect(lookupFoodMacros('x')).rejects.toMatchObject({ status: 404 })
  })
})
