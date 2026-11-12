import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ConfirmDialog } from './ConfirmDialog'

function renderDialog(isPending = false, error?: string) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <ConfirmDialog
      title="Delete trip?"
      body={<p>Enchantments will be permanently deleted.</p>}
      confirmLabel="Delete"
      pendingLabel="Deleting…"
      isPending={isPending}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    />,
  )
  return { onConfirm, onClose }
}

describe('ConfirmDialog', () => {
  it('is a modal dialog named by its title', () => {
    renderDialog()
    expect(screen.getByRole('dialog', { name: 'Delete trip?' })).toHaveAttribute('aria-modal', 'true')
  })

  it('confirms', async () => {
    const { onConfirm, onClose } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('cancels', async () => {
    const { onConfirm, onClose } = renderDialog()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalledOnce()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('while pending, shows the pending label and disables both buttons', () => {
    renderDialog(true)
    expect(screen.getByRole('button', { name: 'Deleting…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
  })

  it('can’t be closed from the backdrop while pending', async () => {
    const { onClose } = renderDialog(true)
    await userEvent.click(screen.getByRole('heading').closest('.fixed')!)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('shows why the last confirm failed', () => {
    renderDialog(false, 'Not found')
    expect(screen.getByRole('alert')).toHaveTextContent('Not found')
  })
})
