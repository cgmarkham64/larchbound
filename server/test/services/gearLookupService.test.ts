import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lastUserMessage, textResponse, webSearchResponse } from '../anthropic'
import { lookupGearProduct } from '../../src/services/gearLookupService'

const { create } = vi.hoisted(() => ({ create: vi.fn() }))
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create } } }))

beforeEach(() => create.mockReset())

const MARIPOSA = {
  brand: 'Gossamer Gear', name: 'Mariposa 60', category: 'pack',
  link: 'https://www.gossamergear.com/products/mariposa-60',
  variants: [{ label: 'Small', weightGrams: 918 }, { label: 'Medium', weightGrams: 938 }],
  volumeL: 60, confidence: 'high',
}

describe('lookupGearProduct', () => {
  it('returns the validated pre-fill and confidence', async () => {
    create.mockResolvedValue(webSearchResponse('```json\n' + JSON.stringify(MARIPOSA) + '\n```'))
    const { confidence, ...rest } = MARIPOSA

    await expect(lookupGearProduct('mariposa 60')).resolves.toEqual({ product: rest, confidence })
    expect(lastUserMessage(create)).toContain('mariposa 60')
  })

  it('drops fields it cannot use and treats an unknown confidence as low', async () => {
    create.mockResolvedValue(webSearchResponse(JSON.stringify({ ...MARIPOSA, category: 'backpack', confidence: 'certain' })))
    const result = await lookupGearProduct('mariposa 60')
    expect(result.product.category).toBeUndefined()
    expect(result.product.name).toBe('Mariposa 60')
    expect(result.confidence).toBe('low')
  })

  it('comes back empty (not an error) when the answer has no JSON', async () => {
    create.mockResolvedValue(textResponse('I could not find that product.'))
    await expect(lookupGearProduct('mystery tent')).resolves.toEqual({ product: {}, confidence: 'low' })
  })
})
