// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../store/auth'
import { clearCacheOnUserChange } from './clearCacheOnUserChange'

const user = (id: string) => ({ id, email: `${id}@test.local`, name: id })

describe('clearCacheOnUserChange', () => {
  let qc: QueryClient
  let stop: () => void

  beforeEach(() => {
    useAuthStore.setState({ token: 't', user: user('alice') })
    qc = new QueryClient()
    stop?.()
    stop = clearCacheOnUserChange(qc, useAuthStore)
    qc.setQueryData(['myContacts'], [{ id: 'mom' }])
  })

  const cached = () => qc.getQueryData(['myContacts'])

  it('keeps the cache for the same person (token refresh, profile edits)', () => {
    useAuthStore.getState().setAuth('t2', user('alice'))
    useAuthStore.getState().updateUser({ name: 'Alice B' })
    expect(cached()).toBeDefined()
  })

  it('clears it on sign-out', () => {
    useAuthStore.getState().clearAuth()
    expect(cached()).toBeUndefined()
  })

  it('clears it when someone else signs in', () => {
    useAuthStore.getState().setAuth('t3', user('bob'))
    expect(cached()).toBeUndefined()
  })
})
