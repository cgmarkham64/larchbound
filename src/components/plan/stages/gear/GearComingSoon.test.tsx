import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GearComingSoon } from './GearComingSoon'

describe('GearComingSoon', () => {
  it('explains the stage is on its way and offers nothing to edit', () => {
    render(<GearComingSoon />)
    expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeVisible()
    expect(screen.getByText(/doesn't count toward your trip's progress/)).toBeVisible()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})
