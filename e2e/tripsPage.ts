import type { Page } from '@playwright/test'
import { expect } from './fixtures'

/** Opens /trips and selects the trip card titled `title`, showing its detail view. */
export async function openTrip(page: Page, title: string) {
  await page.goto('/trips')
  await tripCard(page, title).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

/** The trip's card in the sidebar — its title is the card's button. */
export function tripCard(page: Page, title: string) {
  return page.getByRole('button', { name: title, exact: true })
}

export function notificationBell(page: Page) {
  return page.getByRole('button', { name: 'Notifications' })
}

export async function openNotifications(page: Page) {
  await notificationBell(page).click()
  await expect(notificationBell(page)).toHaveAttribute('aria-expanded', 'true')
}
