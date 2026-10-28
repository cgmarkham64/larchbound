// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import { extractApiError, httpStatusOf, initials, isClientError, isOwnedBy, isSafeExternalUrl, roleLabel } from './utils'

function httpError(status: number, data: unknown = {}) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, { status, statusText: '', headers: {}, config, data })
}

describe('initials', () => {
  it.each([
    ['Test Owner', 'TO'], ['ada', 'A'], ['Mary Ann Smith', 'MA'], ['  extra   spaces ', 'ES'], ['', '?'], [undefined, '?'],
  ])('%j → %s', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})

describe('isOwnedBy', () => {
  it('needs a signed-in user matching the owner', () => {
    expect(isOwnedBy('a', 'a')).toBe(true)
    expect(isOwnedBy('a', 'b')).toBe(false)
    expect(isOwnedBy(undefined, undefined)).toBe(false)
  })
})

describe('HTTP errors', () => {
  it('reads the status of a failed request, not of other errors', () => {
    expect(httpStatusOf(httpError(404))).toBe(404)
    expect(httpStatusOf(new Error('offline'))).toBeUndefined()
  })

  it.each([
    [400, true], [403, true], [404, true], [408, false], [429, false], [500, false], [503, false],
  ])('treats %d as a non-retryable client error: %s', (status, expected) => {
    expect(isClientError(httpError(status))).toBe(expected)
  })

  it('never treats a network failure as a client error', () => {
    expect(isClientError(new Error('offline'))).toBe(false)
  })

  it("pulls the API's error message out of a response", () => {
    expect(extractApiError(httpError(400, { error: 'Bad waypoint' }))).toBe('Bad waypoint')
    expect(extractApiError(httpError(500))).toBeUndefined()
    expect(extractApiError(null)).toBeUndefined()
  })

  it('ignores error bodies that are not a string message', () => {
    expect(extractApiError(httpError(400, { error: { code: 42 } }))).toBeUndefined()
    expect(extractApiError(httpError(502, '<html>Bad gateway</html>'))).toBeUndefined()
    expect(extractApiError({ response: { data: { error: 'not from axios' } } })).toBeUndefined()
  })
})

describe('isSafeExternalUrl', () => {
  it.each([
    ['https://www.recreation.gov/permits/233273', true],
    ['http://fs.usda.gov', true],
    ['javascript:alert(1)', false],
    ['data:text/html,<script>', false],
    ['ftp://example.com', false],
    ['recreation.gov', false],
    ['', false],
  ])('%s → %s', (url, expected) => {
    expect(isSafeExternalUrl(url)).toBe(expected)
  })
})

describe('roleLabel', () => {
  it('labels read as Viewer and edit or a missing role as Editor', () => {
    expect(roleLabel('read')).toBe('Viewer')
    expect(roleLabel('edit')).toBe('Editor')
    expect(roleLabel(undefined)).toBe('Editor')
  })
})
