// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { shenandoahScore, suggestHard } from './trailDifficulty'

describe('trail difficulty', () => {
  it('scores √(gain × 2 × miles)', () => {
    expect(shenandoahScore(2, 2500)).toBe(100)
    expect(shenandoahScore(0, 4000)).toBe(0)
  })

  it('suggests a hard day from a score of 350', () => {
    // 350² / 2 = 61,250 gain-miles.
    expect(suggestHard(12.25, 5000)).toBe(true)
    expect(suggestHard(12, 5000)).toBe(false)
  })
})
