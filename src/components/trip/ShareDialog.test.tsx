import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/renderWithProviders'
import { makeHttpError, makeTrip } from '../../test/factories'
import * as usersApi from '../../lib/users'
import * as tripsApi from '../../lib/trips'
import type { Trip } from '../../types'
import { ShareDialog } from './ShareDialog'
import { SEARCH_DEBOUNCE_MS } from './useUserSearch'

vi.mock('../../lib/users')
vi.mock('../../lib/trips')

const EDDIE = { sub: 'editor-sub', name: 'Eddie Editor' }
const VERA = { sub: 'viewer-sub', name: 'Vera Viewer' }

function renderDialog(trip: Trip = makeTrip()) {
  const onClose = vi.fn()
  renderWithProviders(<ShareDialog trip={trip} onClose={onClose} />)
  return { trip, onClose }
}

/** The "People with access" row for a person, found by their name. */
function rowFor(name: string) {
  return screen.getByText(name).parentElement!
}

async function search(text: string) {
  await userEvent.type(screen.getByPlaceholderText('Search by name or email…'), text)
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(usersApi.searchUsers).mockResolvedValue([EDDIE])
  vi.mocked(usersApi.shareTrip).mockResolvedValue()
  vi.mocked(tripsApi.unshareTrip).mockResolvedValue()
})

describe('ShareDialog collaborator list', () => {
  it('lists collaborators with their role, and pending invites', () => {
    renderDialog(makeTrip({
      sharedWith: [{ ...EDDIE, role: 'edit' }],
      pendingInvites: [{ ...VERA, role: 'read' }],
    }))
    expect(rowFor('Eddie Editor')).toHaveTextContent('Editor')
    expect(rowFor('Eddie Editor')).not.toHaveTextContent('PENDING')
    expect(rowFor('Vera Viewer')).toHaveTextContent('PENDING')
    expect(rowFor('Vera Viewer')).toHaveTextContent('Viewer')
  })

  it('says when nobody else has access', () => {
    renderDialog()
    expect(screen.getByText('No collaborators yet')).toBeInTheDocument()
  })

  it('removes a collaborator', async () => {
    const { trip } = renderDialog(makeTrip({ sharedWith: [{ ...EDDIE, role: 'edit' }] }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(vi.mocked(tripsApi.unshareTrip)).toHaveBeenCalledWith(trip._id, EDDIE.sub)
    expect(screen.queryByText('Eddie Editor')).not.toBeInTheDocument()
  })

  it('cancels a pending invite', async () => {
    const { trip } = renderDialog(makeTrip({ pendingInvites: [{ ...VERA, role: 'read' }] }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(vi.mocked(tripsApi.unshareTrip)).toHaveBeenCalledWith(trip._id, VERA.sub)
    expect(screen.queryByText('Vera Viewer')).not.toBeInTheDocument()
  })
})

describe('ShareDialog failed removal', () => {
  it('puts a collaborator back in place and says so when the server refuses', async () => {
    vi.mocked(tripsApi.unshareTrip).mockRejectedValue(new Error('offline'))
    renderDialog(makeTrip({ sharedWith: [{ ...EDDIE, role: 'edit' }, { ...VERA, role: 'read' }] }))
    await userEvent.click(within(rowFor('Eddie Editor')).getByRole('button', { name: 'Remove' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't remove Eddie Editor")
    const names = screen.getAllByText(/^(Eddie Editor|Vera Viewer)$/).map((el) => el.textContent)
    expect(names).toEqual(['Eddie Editor', 'Vera Viewer'])
  })

  it('a failed invite cancel keeps the invite listed as pending', async () => {
    vi.mocked(tripsApi.unshareTrip).mockRejectedValue(new Error('offline'))
    renderDialog(makeTrip({ pendingInvites: [{ ...VERA, role: 'read' }] }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't cancel the invite to Vera Viewer")
    expect(rowFor('Vera Viewer')).toHaveTextContent('PENDING')
  })
})

describe('ShareDialog invites', () => {
  it('searches as you type and invites the picked user as an editor by default', async () => {
    const { trip } = renderDialog()
    await search('Ed')
    await userEvent.click(await screen.findByRole('button', { name: /Eddie Editor/ }))
    expect(usersApi.shareTrip).toHaveBeenCalledWith(trip._id, EDDIE.sub, 'edit')
    expect(await screen.findByText('✓ Invite sent to Eddie Editor')).toBeInTheDocument()
    expect(rowFor('Eddie Editor')).toHaveTextContent('PENDING')
    expect(screen.getByPlaceholderText('Search by name or email…')).toHaveValue('')
  })

  it('invites as a viewer when "Can view" is picked', async () => {
    const { trip } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Can view' }))
    await search('Ed')
    await userEvent.click(await screen.findByRole('button', { name: /Eddie Editor/ }))
    expect(usersApi.shareTrip).toHaveBeenCalledWith(trip._id, EDDIE.sub, 'read')
    await waitFor(() => expect(rowFor('Eddie Editor')).toHaveTextContent('Viewer'))
  })

  it('Enter invites the top result', async () => {
    const { trip } = renderDialog()
    await search('Ed')
    await screen.findByRole('button', { name: /Eddie Editor/ })
    await userEvent.keyboard('{Enter}')
    expect(usersApi.shareTrip).toHaveBeenCalledWith(trip._id, EDDIE.sub, 'edit')
  })

  it('Enter with no match says nobody was found', async () => {
    vi.mocked(usersApi.searchUsers).mockResolvedValue([])
    renderDialog()
    await search('Zed')
    await screen.findByText('No users found')
    await userEvent.keyboard('{Enter}')
    expect(screen.getByText('No user found with that name or email')).toBeInTheDocument()
    expect(usersApi.shareTrip).not.toHaveBeenCalled()
  })

  it('does not search on a single character', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      renderDialog()
      await search('E')
      // Well past the debounce, so a search that was merely late would still be seen.
      await act(() => vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS * 10))
      expect(usersApi.searchUsers).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the server’s reason when an invite fails, and lists nobody new', async () => {
    vi.mocked(usersApi.shareTrip).mockRejectedValue(makeHttpError(409, { error: 'Already shared' }))
    renderDialog()
    await search('Ed')
    await userEvent.click(await screen.findByRole('button', { name: /Eddie Editor/ }))
    expect(await screen.findByText('Already shared')).toBeInTheDocument()
    expect(screen.getByText('No collaborators yet')).toBeInTheDocument()
  })

  it('re-inviting someone already listed doesn’t list them twice', async () => {
    renderDialog(makeTrip({ pendingInvites: [{ ...EDDIE, role: 'edit' }] }))
    await search('Ed')
    await userEvent.click(await screen.findByRole('button', { name: /Eddie Editor/ }))
    await screen.findByText('✓ Invite sent to Eddie Editor')
    expect(screen.getAllByText('Eddie Editor')).toHaveLength(1)
  })
})
