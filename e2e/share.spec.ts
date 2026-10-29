import type { Page } from '@playwright/test'
import { expect, registerUser, test } from './fixtures'
import type { TestUser } from './fixtures'
import { inviteToTrip, seedSharedTrip, seedTrip } from './trips'
import { notificationBell, openNotifications, openTrip, tripCard } from './tripsPage'

const INVITEE_NAME = 'Invited Hiker'

function shareDialog(page: Page) {
  return page.getByRole('dialog', { name: 'Share trip' })
}

async function inviteFromShareDialog(page: Page, invitee: TestUser) {
  await page.getByRole('button', { name: 'Share' }).click()
  const dialog = shareDialog(page)
  // Search by the invitee's unique email — names aren't unique across parallel tests.
  await dialog.getByLabel('Invite someone').fill(invitee.user.email)
  await dialog.getByRole('button', { name: invitee.user.name }).click()
  await expect(dialog.getByText(`Invite sent to ${invitee.user.name}`)).toBeVisible()
  return dialog
}

/** A collaborator's view of the trip: the "Shared trip" badge and Leave, but no owner actions. */
async function expectMemberView(page: Page) {
  await expect(page.getByText('Shared trip', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Leave' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share', exact: true })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Delete', exact: true })).toBeHidden()
}

test('an invite accepted from the bell shares the trip, without owner controls', async ({ loggedInPage: page, request, pageAs, testUser: owner }) => {
  const invitee = await registerUser(request, INVITEE_NAME)
  const trip = await seedTrip(owner)

  await test.step('the owner invites them from the Share dialog', async () => {
    await openTrip(page, trip.title)
    const dialog = await inviteFromShareDialog(page, invitee)
    const row = dialog.getByText(invitee.user.name, { exact: true }).locator('..')
    await expect(row).toContainText('PENDING')
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()
  })

  const inviteePage = await pageAs(invitee)
  await test.step('the invitee accepts from the notification bell', async () => {
    await inviteePage.goto('/trips')
    await expect(tripCard(inviteePage, trip.title)).toBeHidden()
    await expect(notificationBell(inviteePage)).toContainText('1')
    await openNotifications(inviteePage)
    await expect(inviteePage.getByText(`${owner.user.name} invited you to collaborate on a trip`)).toBeVisible()
    await inviteePage.getByRole('button', { name: 'Accept' }).click()
    await expect(inviteePage.getByText('✓ Accepted')).toBeVisible()
  })

  await test.step('the trip shows up for them as a shared trip', async () => {
    await expect(tripCard(inviteePage, trip.title)).toBeVisible()
    await expect(inviteePage.getByText(`Shared by ${owner.user.name}`)).toBeVisible()
    await tripCard(inviteePage, trip.title).click()
    await expectMemberView(inviteePage)
  })

  await test.step('the owner is told, and sees them as an editor', async () => {
    await page.reload()
    await openNotifications(page)
    await expect(page.getByText(`${invitee.user.name} accepted your invite`)).toBeVisible()
    await notificationBell(page).click()
    await openTrip(page, trip.title)
    await page.getByRole('button', { name: 'Share' }).click()
    const row = shareDialog(page).getByText(invitee.user.name, { exact: true }).locator('..')
    await expect(row).toContainText('Editor')
    await expect(row).not.toContainText('PENDING')
  })
})

test('a declined invite leaves the trip unshared and tells the owner', async ({ loggedInPage: page, request, pageAs, testUser: owner }) => {
  const invitee = await registerUser(request, INVITEE_NAME)
  const trip = await seedTrip(owner)
  await inviteToTrip(owner, trip._id, invitee)

  const inviteePage = await pageAs(invitee)
  await inviteePage.goto('/trips')
  await openNotifications(inviteePage)
  await inviteePage.getByRole('button', { name: 'Decline' }).click()
  await expect(inviteePage.getByText('Declined', { exact: true })).toBeVisible()
  await inviteePage.reload()
  await expect(inviteePage.getByText('No trip selected')).toBeVisible()
  await expect(tripCard(inviteePage, trip.title)).toBeHidden()

  await page.goto('/trips')
  await openNotifications(page)
  await expect(page.getByText(`${invitee.user.name} declined your invite`)).toBeVisible()
})

test('a collaborator the owner removes loses access to the trip', async ({ loggedInPage: page, request, pageAs, testUser: owner }) => {
  const member = await registerUser(request, INVITEE_NAME)
  const trip = await seedSharedTrip(owner, member)

  await openTrip(page, trip.title)
  await page.getByRole('button', { name: 'Share' }).click()
  const dialog = shareDialog(page)
  const unshared = page.waitForResponse((res) => res.request().method() === 'DELETE' && res.url().includes('/share/'))
  await dialog.getByRole('button', { name: 'Remove' }).click()
  expect((await unshared).ok()).toBe(true)
  await expect(dialog.getByText('No collaborators yet')).toBeVisible()

  const memberPage = await pageAs(member)
  await memberPage.goto('/trips')
  await expect(memberPage.getByText('No trip selected')).toBeVisible()
  await expect(tripCard(memberPage, trip.title)).toBeHidden()
  // A link they kept to the trip's plan now says why it's closed.
  await memberPage.goto(`/plan?id=${trip._id}`)
  await expect(memberPage.getByText('Looks like you got uninvited')).toBeVisible()
})

test('a collaborator can leave a shared trip', async ({ request, pageAs }) => {
  const owner = await registerUser(request, 'Trip Owner')
  const member = await registerUser(request, INVITEE_NAME)
  const trip = await seedSharedTrip(owner, member)

  const memberPage = await pageAs(member)
  await openTrip(memberPage, trip.title)
  await memberPage.getByRole('button', { name: 'Leave' }).click()
  const confirm = memberPage.getByRole('dialog', { name: 'Leave trip?' })
  await confirm.getByRole('button', { name: 'Leave trip' }).click()
  await expect(confirm).toBeHidden()

  await expect(memberPage.getByText('No trip selected')).toBeVisible()
  await expect(tripCard(memberPage, trip.title)).toBeHidden()
  // The owner keeps the trip, without the member.
  const ownerPage = await pageAs(owner)
  await openTrip(ownerPage, trip.title)
  await ownerPage.getByRole('button', { name: 'Share' }).click()
  await expect(shareDialog(ownerPage).getByText('No collaborators yet')).toBeVisible()
})
