import { describe, expect, it } from 'vitest'
import { parseClientErrorReport } from '../../src/utils/clientErrorReport'

const report = { kind: 'render', message: 'boom', url: '/plan?id=1' }

describe('parseClientErrorReport', () => {
  it('keeps the known fields and drops everything else', () => {
    const parsed = parseClientErrorReport({ ...report, stack: 'at x', componentStack: 'in Y', userSub: 'spoofed' })
    expect(parsed).toEqual({ ...report, stack: 'at x', componentStack: 'in Y' })
  })

  it('defaults a missing url to empty and leaves missing stacks undefined', () => {
    expect(parseClientErrorReport({ kind: 'uncaught', message: 'x' })).toEqual({
      kind: 'uncaught', message: 'x', url: '', stack: undefined, componentStack: undefined,
    })
  })

  it('truncates every string field', () => {
    const long = 'a'.repeat(10_000)
    const parsed = parseClientErrorReport({ kind: 'unhandledrejection', message: long, url: long, stack: long, componentStack: long })
    expect(parsed?.message).toHaveLength(500)
    expect(parsed?.url).toHaveLength(500)
    expect(parsed?.stack).toHaveLength(4000)
    expect(parsed?.componentStack).toHaveLength(4000)
  })

  it('ignores non-string optional fields', () => {
    expect(parseClientErrorReport({ ...report, url: 42, stack: { a: 1 } })).toMatchObject({ url: '', stack: undefined })
  })

  it.each([
    ['null', null],
    ['an array', [report]],
    ['an unknown kind', { ...report, kind: 'fatal' }],
    ['a missing message', { kind: 'render' }],
    ['a non-string message', { ...report, message: { text: 'boom' } }],
  ])('rejects %s', (_case, body) => {
    expect(parseClientErrorReport(body)).toBeNull()
  })
})
