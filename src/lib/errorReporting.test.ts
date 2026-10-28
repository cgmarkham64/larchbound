import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.fn()
vi.mock('./api', () => ({ api: { post } }))

// The dedupe set and per-page cap live at module level, so each test loads a fresh copy.
async function loadReporting() {
  vi.resetModules()
  return import('./errorReporting')
}

beforeEach(() => {
  post.mockReset().mockResolvedValue({})
})

describe('reportClientError', () => {
  it('posts the error with where it happened', async () => {
    const { reportClientError } = await loadReporting()
    const error = new Error('Cannot read properties of undefined')
    reportClientError('render', error, '\n    at FoodStage')
    expect(post).toHaveBeenCalledWith('/api/client-errors', {
      kind: 'render', message: 'Cannot read properties of undefined', stack: error.stack,
      componentStack: '\n    at FoodStage', url: '/',
    })
  })

  it('reports non-Error values as their string form', async () => {
    const { reportClientError } = await loadReporting()
    reportClientError('unhandledrejection', 'timeout')
    expect(post.mock.calls[0][1]).toMatchObject({ kind: 'unhandledrejection', message: 'timeout' })
  })

  it('reports each distinct message once', async () => {
    const { reportClientError } = await loadReporting()
    reportClientError('uncaught', new Error('boom'))
    reportClientError('uncaught', new Error('boom'))
    reportClientError('render', new Error('boom'))
    expect(post).toHaveBeenCalledTimes(1)
  })

  it('stops after 10 reports per page load', async () => {
    const { reportClientError } = await loadReporting()
    for (let i = 0; i < 15; i++) reportClientError('uncaught', new Error(`error ${i}`))
    expect(post).toHaveBeenCalledTimes(10)
  })

  it('swallows a failed report', async () => {
    const { reportClientError } = await loadReporting()
    post.mockRejectedValue(new Error('offline'))
    expect(() => reportClientError('uncaught', new Error('boom'))).not.toThrow()
    await vi.waitFor(() => expect(post).toHaveBeenCalled())
  })
})

describe('React root error options', () => {
  it('logs to the console and reports caught errors as render errors', async () => {
    const { reactRootErrorOptions } = await loadReporting()
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    reactRootErrorOptions.onCaughtError(new Error('bad render'), { componentStack: '\n    at Stage' })
    expect(consoleError).toHaveBeenCalled()
    expect(post.mock.calls[0][1]).toMatchObject({ kind: 'render', message: 'bad render', componentStack: '\n    at Stage' })
    consoleError.mockRestore()
  })
})

describe('installGlobalErrorHandlers', () => {
  it('reports uncaught errors and unhandled rejections', async () => {
    const { installGlobalErrorHandlers } = await loadReporting()
    installGlobalErrorHandlers()
    window.dispatchEvent(new ErrorEvent('error', { error: new Error('handler threw'), message: 'handler threw' }))
    const rejection = new Event('unhandledrejection')
    Object.assign(rejection, { reason: new Error('promise rejected') })
    window.dispatchEvent(rejection)
    expect(post.mock.calls.map((c) => [c[1].kind, c[1].message])).toEqual([
      ['uncaught', 'handler threw'],
      ['unhandledrejection', 'promise rejected'],
    ])
  })
})
