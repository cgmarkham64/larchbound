import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders } from 'axios'
import { renderWithProviders } from '../../test/renderWithProviders'
import { makeTrip } from '../../test/factories'
import * as tripsApi from '../../lib/trips'
import { DeleteConfirm } from './DeleteConfirm'
import { LeaveConfirm } from './LeaveConfirm'

vi.mock('../../lib/trips')

function apiError(status: number, error: string) {
  const config = { headers: new AxiosHeaders() }
  return new AxiosError(error, undefined, config, undefined, {
    status, statusText: '', headers: {}, config, data: { error },
  })
}

// DeleteConfirm and LeaveConfirm differ only in their request, labels and callback.
const cases = [
  {
    name: 'DeleteConfirm',
    mock: tripsApi.deleteTrip,
    confirmLabel: 'Delete',
    fallback: "Couldn't delete the trip. Try again.",
    render: (onDone: () => void) => <DeleteConfirm trip={makeTrip()} onClose={vi.fn()} onDeleted={onDone} />,
  },
  {
    name: 'LeaveConfirm',
    mock: tripsApi.leaveTrip,
    confirmLabel: 'Leave trip',
    fallback: "Couldn't leave the trip. Try again.",
    render: (onDone: () => void) => <LeaveConfirm trip={makeTrip()} onClose={vi.fn()} onLeft={onDone} />,
  },
]

beforeEach(() => {
  vi.resetAllMocks()
})

describe.each(cases)('$name', ({ mock, confirmLabel, fallback, render }) => {
  it('calls back once the request succeeds', async () => {
    vi.mocked(mock).mockResolvedValue()
    const onDone = vi.fn()
    renderWithProviders(render(onDone))
    await userEvent.click(screen.getByRole('button', { name: confirmLabel }))
    expect(onDone).toHaveBeenCalledOnce()
  })

  it('stays open with the server’s reason when the request fails', async () => {
    vi.mocked(mock).mockRejectedValue(apiError(403, 'Forbidden'))
    const onDone = vi.fn()
    renderWithProviders(render(onDone))
    await userEvent.click(screen.getByRole('button', { name: confirmLabel }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Forbidden')
    expect(onDone).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: confirmLabel })).toBeEnabled()
  })

  it('falls back to a generic message when the failure has no reason', async () => {
    vi.mocked(mock).mockRejectedValue(new Error('Network Error'))
    renderWithProviders(render(vi.fn()))
    await userEvent.click(screen.getByRole('button', { name: confirmLabel }))
    expect(await screen.findByRole('alert')).toHaveTextContent(fallback)
  })

  it('clears the error when retried', async () => {
    vi.mocked(mock).mockRejectedValueOnce(new Error('Network Error')).mockResolvedValue()
    renderWithProviders(render(vi.fn()))
    await userEvent.click(screen.getByRole('button', { name: confirmLabel }))
    await screen.findByRole('alert')
    await userEvent.click(screen.getByRole('button', { name: confirmLabel }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
