import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import * as notificationsApi from '../../lib/notifications'
import type { AppNotification } from '../../types'
import { NotificationBell } from './NotificationBell'

vi.mock('../../lib/notifications')

let nextId = 1

function makeNotification(overrides: Partial<AppNotification> = {}): AppNotification {
  const now = new Date().toISOString()
  return {
    _id: `n${nextId++}`,
    toSub: 'owner-sub',
    fromSub: 'editor-sub',
    fromName: 'Eddie Editor',
    type: 'invite_accepted',
    tripId: 't1',
    tripTitle: 'Enchantments',
    read: false,
    status: 'accepted',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

const invite = (overrides: Partial<AppNotification> = {}) =>
  makeNotification({ type: 'trip_share_invite', status: 'pending', ...overrides })

async function renderBell(notifications: AppNotification[]) {
  vi.mocked(notificationsApi.fetchNotifications).mockResolvedValue(notifications)
  renderWithProviders(<NotificationBell />)
  const bell = screen.getByRole('button', { name: 'Notifications' })
  await waitFor(() => expect(notificationsApi.fetchNotifications).toHaveBeenCalled())
  return bell
}

beforeEach(() => {
  vi.resetAllMocks()
  for (const fn of ['acceptInvite', 'declineInvite', 'markAllRead', 'dismissNotification'] as const) {
    vi.mocked(notificationsApi[fn]).mockResolvedValue()
  }
})

describe('NotificationBell badge', () => {
  it('counts unread notifications and pending invites', async () => {
    const bell = await renderBell([
      makeNotification(),
      makeNotification({ read: true }),
      invite({ read: true }),
    ])
    await waitFor(() => expect(bell).toHaveTextContent('2'))
  })

  it('caps the count at 9+', async () => {
    const bell = await renderBell(Array.from({ length: 12 }, () => makeNotification()))
    await waitFor(() => expect(bell).toHaveTextContent('9+'))
  })

  it('shows no badge when everything is read', async () => {
    const bell = await renderBell([makeNotification({ read: true })])
    await userEvent.click(bell)
    await screen.findByText('Eddie Editor accepted your invite')
    expect(bell.textContent).toBe('')
  })
})

describe('NotificationBell panel', () => {
  it('marks everything read when opened, not when closed', async () => {
    const bell = await renderBell([makeNotification()])
    await userEvent.click(bell)
    expect(notificationsApi.markAllRead).toHaveBeenCalledTimes(1)
    await userEvent.click(bell)
    expect(notificationsApi.markAllRead).toHaveBeenCalledTimes(1)
  })

  it('says so when there are no notifications', async () => {
    const bell = await renderBell([])
    await userEvent.click(bell)
    expect(screen.getByText('No notifications')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark all read' })).not.toBeInTheDocument()
  })

  it('accepts and declines a pending invite', async () => {
    const pending = invite({ tripTitle: 'Wonderland Trail' })
    const bell = await renderBell([pending])
    await userEvent.click(bell)
    expect(screen.getByText('Eddie Editor invited you to collaborate on a trip')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }))
    expect(vi.mocked(notificationsApi.acceptInvite).mock.calls[0][0]).toBe(pending._id)
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }))
    expect(vi.mocked(notificationsApi.declineInvite).mock.calls[0][0]).toBe(pending._id)
  })

  it('a pending invite can’t be dismissed — it has to be answered', async () => {
    const bell = await renderBell([invite()])
    await userEvent.click(bell)
    expect(screen.queryByTitle('Dismiss')).not.toBeInTheDocument()
  })

  it('dismisses an answered notification', async () => {
    const answered = makeNotification({ type: 'invite_declined', status: 'declined' })
    const bell = await renderBell([answered])
    await userEvent.click(bell)
    expect(screen.getByText('Eddie Editor declined your invite')).toBeInTheDocument()
    await userEvent.click(screen.getByTitle('Dismiss'))
    expect(vi.mocked(notificationsApi.dismissNotification).mock.calls[0][0]).toBe(answered._id)
  })

  it('shows how an answered invite went', async () => {
    const bell = await renderBell([
      invite({ status: 'accepted', tripTitle: 'Accepted trip' }),
      invite({ status: 'declined', tripTitle: 'Declined trip' }),
    ])
    await userEvent.click(bell)
    expect(screen.getByText('✓ Accepted')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Accept' })).not.toBeInTheDocument()
    expect(screen.getByText('Declined')).toBeInTheDocument()
  })

  it('closes on a click outside', async () => {
    const bell = await renderBell([])
    await userEvent.click(bell)
    expect(bell).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(document.body)
    expect(bell).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('No notifications')).not.toBeInTheDocument()
  })

  it('only the invite being accepted shows as busy', async () => {
    let finish!: () => void
    vi.mocked(notificationsApi.acceptInvite).mockReturnValue(new Promise<void>((resolve) => { finish = resolve }))
    const bell = await renderBell([invite({ tripTitle: 'First' }), invite({ tripTitle: 'Second' })])
    await userEvent.click(bell)
    const [first, second] = await screen.findAllByRole('button', { name: 'Accept' })
    await userEvent.click(first)
    await waitFor(() => expect(screen.getByRole('button', { name: '…' })).toBeDisabled())
    expect(second).toBeEnabled()
    finish()
  })
})
