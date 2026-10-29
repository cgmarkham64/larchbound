import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeTrip } from '../../test/factories'
import { TripListItem } from './TripListItem'

function renderItem(isSelected = false) {
  const trip = makeTrip()
  const handlers = { onSelect: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn() }
  render(<TripListItem trip={trip} isSelected={isSelected} isOwner sys="imperial" {...handlers} />)
  return { trip, ...handlers }
}

describe('TripListItem', () => {
  it('opens the trip from the keyboard', async () => {
    const { trip, onSelect } = renderItem()
    await userEvent.tab()
    expect(screen.getByRole('button', { name: 'Enchantments' })).toHaveFocus()
    await userEvent.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledWith(trip)
  })

  it('edits and deletes without also opening the trip', async () => {
    const { trip, onSelect, onEdit, onDelete } = renderItem()
    await userEvent.click(screen.getByRole('button', { name: `Edit ${trip.title}` }))
    await userEvent.click(screen.getByRole('button', { name: `Delete ${trip.title}` }))
    expect(onEdit).toHaveBeenCalledWith(trip)
    expect(onDelete).toHaveBeenCalledWith(trip)
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('marks the selected trip as current', () => {
    renderItem(true)
    expect(screen.getByRole('button', { name: 'Enchantments' })).toHaveAttribute('aria-current', 'true')
  })
})
