import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from '@testing-library/react'
import { spyOnInvalidations } from '../test/queryClientSpies'
import { renderHookWithProviders, TEST_USER } from '../test/renderWithProviders'
import * as notificationsApi from '../lib/notifications'
import {
  useNotifications, useAcceptInvite, useDeclineInvite, useMarkAllRead, useDismissNotification,
} from './useNotifications'

vi.mock('../lib/notifications')

const NOTIFICATIONS_KEY = ['notifications', TEST_USER.id]
const TRIPS_KEY = ['trips', TEST_USER.id]

beforeEach(() => {
  vi.resetAllMocks()
})

describe('useNotifications', () => {
  it('does not poll while signed out', () => {
    const { result } = renderHookWithProviders(() => useNotifications(), { user: null })
    expect(result.current.fetchStatus).toBe('idle')
    expect(notificationsApi.fetchNotifications).not.toHaveBeenCalled()
  })
})

describe('notification mutations', () => {
  it('accepting an invite refreshes notifications and the trip list, which now has the trip', async () => {
    vi.mocked(notificationsApi.acceptInvite).mockResolvedValue()
    const { result, queryClient } = renderHookWithProviders(() => useAcceptInvite())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync('n1'))
    expect(vi.mocked(notificationsApi.acceptInvite).mock.calls[0][0]).toBe('n1')
    expect(keys()).toEqual([NOTIFICATIONS_KEY, TRIPS_KEY])
  })

  it.each([
    { name: 'useDeclineInvite', hook: useDeclineInvite, mock: notificationsApi.declineInvite },
    { name: 'useDismissNotification', hook: useDismissNotification, mock: notificationsApi.dismissNotification },
  ])('$name refreshes notifications only', async ({ hook, mock }) => {
    vi.mocked(mock).mockResolvedValue()
    const { result, queryClient } = renderHookWithProviders(() => hook())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync('n1'))
    expect(vi.mocked(mock).mock.calls[0][0]).toBe('n1')
    expect(keys()).toEqual([NOTIFICATIONS_KEY])
  })

  it('marking all read refreshes notifications only', async () => {
    vi.mocked(notificationsApi.markAllRead).mockResolvedValue()
    const { result, queryClient } = renderHookWithProviders(() => useMarkAllRead())
    const keys = spyOnInvalidations(queryClient)
    await act(() => result.current.mutateAsync())
    expect(keys()).toEqual([NOTIFICATIONS_KEY])
  })
})
