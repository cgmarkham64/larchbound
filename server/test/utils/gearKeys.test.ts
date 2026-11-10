import { describe, expect, it } from 'vitest'
import { brandKey, isNearDuplicateName, nameTokens, searchKey } from '../../src/utils/gearKeys'

describe('gear catalog keys', () => {
  it('ignores case, spacing and punctuation', () => {
    expect(nameTokens('  Mariposa-60 (2024)! ')).toEqual(['mariposa', '60', '2024'])
    expect(brandKey('Gossamer Gear')).toBe(brandKey('gossamergear'))
    expect(searchKey('Gossamer Gear', 'Mariposa 60')).toBe(searchKey('GOSSAMER-GEAR', 'mariposa-60'))
  })

  it.each([
    ['Mariposa', 'Mariposa 60'],
    ['Exos 58', 'exos-58'],
    ['NeoAir XLite NXT', 'NeoAir XLite NXT Max'],
  ])('treats %s and %s as near-duplicates', (a, b) => {
    expect(isNearDuplicateName(a, b)).toBe(true)
  })

  it.each([
    ['Exos 58', 'Exos Pro 55'],
    ['Mariposa 60', 'Gorilla 50'],
    ['', 'Mariposa'],
  ])('keeps %s and %s apart', (a, b) => {
    expect(isNearDuplicateName(a, b)).toBe(false)
  })
})
