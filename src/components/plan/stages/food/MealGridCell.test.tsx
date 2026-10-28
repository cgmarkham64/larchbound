import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MealGridCell } from './MealGridCell'
import type { MealItem } from '../../types'

function item(name: string, overrides: Partial<MealItem> = {}): MealItem {
  return { id: name, name, kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, weightOz: 0, ...overrides }
}

describe('MealGridCell', () => {
  it('shows a dash for an empty meal', () => {
    render(<MealGridCell items={[]} />)
    expect(screen.getByText('—')).toBeInTheDocument()
  })

  it('lists each item and the meal kcal, counting qty', () => {
    render(<MealGridCell items={[item('Oatmeal', { kcal: 400 }), item('Coffee', { kcal: 10, qty: 2 })]} />)
    expect(screen.getByText('Oatmeal')).toBeInTheDocument()
    expect(screen.getByText('Coffee')).toBeInTheDocument()
    expect(screen.getByText('420 kcal')).toBeInTheDocument()
  })

  it('keeps qty apart from the name so truncation never hides it', () => {
    render(<MealGridCell items={[item('Peanut butter packet', { qty: 2 })]} />)
    expect(screen.getByText('Peanut butter packet')).not.toHaveTextContent('×2')
    expect(screen.getByText('×2')).toBeInTheDocument()
  })

  it('caps the list and counts the rest', () => {
    render(<MealGridCell items={['A', 'B', 'C', 'D', 'E'].map(n => item(n))} />)
    expect(screen.queryByText('D')).not.toBeInTheDocument()
    expect(screen.getByText('+2 more')).toBeInTheDocument()
  })

  it('leaves out the kcal line when the meal has none', () => {
    render(<MealGridCell items={[item('Water')]} />)
    expect(screen.queryByText(/kcal/)).not.toBeInTheDocument()
  })
})
