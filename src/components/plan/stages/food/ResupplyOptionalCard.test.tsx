import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ResupplyOptionalCard } from './ResupplyOptionalCard'

describe('ResupplyOptionalCard', () => {
  it('tells short trips they can skip resupply', () => {
    render(<ResupplyOptionalCard tripDays={4} onAddStop={() => {}} />)
    expect(screen.getByText(/most trips under a week carry all their food/i)).toBeInTheDocument()
  })

  it('suggests a stop on trips of a week or more', () => {
    render(<ResupplyOptionalCard tripDays={9} onAddStop={() => {}} />)
    expect(screen.getByText(/this trip is 9 days/i)).toBeInTheDocument()
  })

  it('adds a stop from the button', async () => {
    const onAddStop = vi.fn()
    render(<ResupplyOptionalCard tripDays={4} onAddStop={onAddStop} />)
    await userEvent.click(screen.getByRole('button', { name: /add resupply stop/i }))
    expect(onAddStop).toHaveBeenCalledOnce()
  })

  it('has no add button for viewers', () => {
    render(<ResupplyOptionalCard tripDays={4} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
