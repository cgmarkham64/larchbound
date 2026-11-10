import { Types } from 'mongoose'
import { describe, expect, it } from 'vitest'
import { droppedVariantIds, reconcileVariants } from '../../src/utils/gearVariants'

const small = { _id: new Types.ObjectId(), label: 'Small' }
const medium = { _id: new Types.ObjectId(), label: 'Medium' }
const existing = [small, medium]

describe('reconcileVariants', () => {
  it('keeps ids it is sent and matches the rest by label', () => {
    const next = reconcileVariants(existing, [{ id: String(medium._id), label: 'M' }, { label: 'SMALL', weightGrams: 900 }, { label: 'Large' }])
    expect(next[0]).toEqual({ _id: medium._id, label: 'M' })
    expect(next[1]).toEqual({ _id: small._id, label: 'SMALL', weightGrams: 900 })
    expect([small._id, medium._id].some((id) => id.equals(next[2]._id))).toBe(false)
  })

  it('never gives one existing id to two sizes', () => {
    // "Small" is renamed by id, so a new size labelled "Small" gets a fresh id.
    const next = reconcileVariants(existing, [{ id: String(small._id), label: 'XS' }, { label: 'Small' }])
    expect(next[0]._id.equals(small._id)).toBe(true)
    expect(next[1]._id.equals(small._id)).toBe(false)
  })

  it('400s an id that is not one of the product’s sizes', () => {
    expect(() => reconcileVariants(existing, [{ id: String(new Types.ObjectId()), label: 'Small' }])).toThrow("isn't one of this product's")
    expect(() => reconcileVariants([], [{ id: String(small._id), label: 'Small' }])).toThrow("isn't one of this product's")
  })
})

describe('droppedVariantIds', () => {
  it('lists the existing sizes the next set leaves out', () => {
    const next = reconcileVariants(existing, [{ label: 'Medium' }])
    expect(droppedVariantIds(existing, next)).toEqual([small._id])
  })
})
