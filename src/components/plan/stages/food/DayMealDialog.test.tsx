import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DayMealDialog } from './DayMealDialog'
import type { MealItem, PlanMealEntry } from '../../types'

const OATMEAL: MealItem = { id: 'oat', name: 'Oatmeal', kcal: 400, proteinG: 10, fatG: 6, carbsG: 70, weightOz: 3 }

function day(n: number, breakfast: MealItem[] = []): PlanMealEntry {
  return { n, items: { breakfast, lunch: [], dinner: [], snacks: [] } }
}

function renderDialog(source: PlanMealEntry, plannedDays: number[] = []) {
  render(
    <DayMealDialog
      day={source} dayIndex={source.n - 1} totalDays={3} plannedDays={plannedDays}
      onSave={vi.fn()} onCopyTo={vi.fn()} onClose={vi.fn()}
    />,
  )
}

describe('DayMealDialog copy to days', () => {
  it("can't copy a day with no food, which would wipe the days it lands on", () => {
    renderDialog(day(1), [1])
    expect(screen.getByRole('button', { name: 'Copy to days…' })).toBeDisabled()
  })

  it('names the days that already have meals, and warns before replacing them', async () => {
    renderDialog(day(1, [OATMEAL]), [1])
    await userEvent.click(screen.getByRole('button', { name: 'Copy to days…' }))
    await userEvent.click(screen.getByRole('button', { name: 'D2, already has meals' }))
    expect(screen.getByText('D2 already has meals — copying replaces them.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'D3' })).toHaveAttribute('aria-pressed', 'false')
  })
})
