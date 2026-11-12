import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { isoDateFromToday } from './dates'
import { expectAutosaved, openStage, STAGE, startPlan } from './planWizard'

const TRIP = {
  title: 'Wonderland',
  location: 'Mount Rainier, WA',
  startDate: isoDateFromToday(20),
  endDate: isoDateFromToday(24),
}

async function saveDefaultCalories(page: Page, calories: string) {
  await page.getByRole('button', { name: 'Account' }).click()
  const dialog = page.getByRole('dialog', { name: 'Account' })
  await dialog.getByRole('button', { name: 'Preferences' }).click()
  await dialog.getByLabel('Calories', { exact: true }).fill(calories)
  await dialog.getByRole('button', { name: 'Save preferences' }).click()
  await expect(dialog.getByRole('button', { name: 'Saved' })).toBeVisible()
  return dialog
}

test('a trip follows the account calorie default until it sets its own, and can be switched back', async ({ loggedInPage: page }) => {
  const tripId = await startPlan(page, TRIP)
  await openStage(page, tripId, STAGE.food.n, STAGE.food.heading)
  const calories = page.getByLabel('Calories / day')

  await test.step('a new default reaches the trip, which has none of its own', async () => {
    const dialog = await saveDefaultCalories(page, '3000')
    await expect(dialog.getByRole('region', { name: 'Update trip targets' })).toBeHidden()
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(calories).toHaveValue('')
    await expect(calories).toHaveAttribute('placeholder', '3000')
    await expect(page.getByText('Your default')).toBeVisible()
  })

  await test.step('the trip sets its own', async () => {
    await expectAutosaved(page, () => calories.fill('4200'))
    await expect(page.getByRole('button', { name: 'Use default (3000)' })).toBeVisible()
  })

  await test.step('changing the default offers to switch the trip over', async () => {
    const dialog = await saveDefaultCalories(page, '3500')
    const prompt = dialog.getByRole('region', { name: 'Update trip targets' })
    await expect(prompt).toContainText(TRIP.title)
    await expect(prompt).toContainText('Calories 4200 → 3500')
    await prompt.getByRole('button', { name: 'Update 1 trip' }).click()
    await expect(prompt).toBeHidden()
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(calories).toHaveValue('')
    await expect(calories).toHaveAttribute('placeholder', '3500')
  })

  await test.step('and it sticks after a reload', async () => {
    await openStage(page, tripId, STAGE.food.n, STAGE.food.heading)
    await expect(calories).toHaveValue('')
    await expect(calories).toHaveAttribute('placeholder', '3500')
  })
})
