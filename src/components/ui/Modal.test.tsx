import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Modal } from './Modal'

describe('Modal', () => {
  const backdropOf = () => screen.getByRole('dialog').parentElement!

  it('closes on a click on the backdrop, but not on one inside the dialog', async () => {
    const onClose = vi.fn()
    render(<Modal label="Account" panelClassName="" onClose={onClose}><input aria-label="Calories" /></Modal>)
    await userEvent.click(screen.getByLabelText('Calories'))
    expect(onClose).not.toHaveBeenCalled()
    await userEvent.click(backdropOf())
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('stays open when a drag starts inside the dialog and is released over the backdrop', async () => {
    const onClose = vi.fn()
    render(<Modal label="Account" panelClassName="" onClose={onClose}><input aria-label="Calories" /></Modal>)
    await userEvent.pointer([
      { keys: '[MouseLeft>]', target: screen.getByLabelText('Calories') },
      { pointerName: 'mouse', target: backdropOf() },
      { keys: '[/MouseLeft]', target: backdropOf() },
    ])
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on Escape', async () => {
    const onClose = vi.fn()
    render(<Modal label="Add gear" panelClassName="" onClose={onClose}><p>Body</p></Modal>)
    await userEvent.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes only the topmost dialog when two are open', async () => {
    const under = vi.fn()
    const over = vi.fn()
    render(
      <>
        <Modal label="Item" panelClassName="" onClose={under}><p>Item</p></Modal>
        <Modal label="Delete?" panelClassName="" onClose={over}><p>Sure?</p></Modal>
      </>,
    )
    await userEvent.keyboard('{Escape}')
    expect(over).toHaveBeenCalledTimes(1)
    expect(under).not.toHaveBeenCalled()
  })

  it('leaves an Escape that something inside already handled, or that clears a search box', async () => {
    const onClose = vi.fn()
    render(
      <Modal label="Share" panelClassName="" onClose={onClose}>
        <input aria-label="Invite" onKeyDown={(e) => { if (e.key === 'Escape') e.preventDefault() }} />
        <input aria-label="Filter" type="search" defaultValue="tent" />
      </Modal>,
    )
    await userEvent.click(screen.getByLabelText('Invite'))
    await userEvent.keyboard('{Escape}')
    await userEvent.click(screen.getByLabelText('Filter'))
    await userEvent.keyboard('{Escape}')
    expect(onClose).not.toHaveBeenCalled()
  })

  it("ignores Escape while it can't be closed", async () => {
    const under = vi.fn()
    render(
      <>
        <Modal label="Item" panelClassName="" onClose={under}><p>Item</p></Modal>
        <Modal label="Deleting" panelClassName=""><p>Deleting…</p></Modal>
      </>,
    )
    await userEvent.keyboard('{Escape}')
    expect(under).not.toHaveBeenCalled()
  })
})
