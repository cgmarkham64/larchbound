import { expect, registerUser, test } from './fixtures'
import { pendingInviteTo, seedSharedTrip, seedTrip } from './trips'
import type { ShareRole } from './trips'
import { openTrip } from './tripsPage'

const ENTRY = {
  title: 'Over Old Snowy',
  miles: '9.5',
  notes: 'Mountain goats on the knife edge, then a long scree descent to Snowgrass Flat.',
  wildlife: 'Mountain goat',
}

test('a journal day with wildlife and a tagged companion survives a reload, and the companion is invited', async ({ loggedInPage: page, request, testUser }) => {
  const companion = await registerUser(request, 'Trail Buddy')
  const trip = await seedTrip(testUser)
  await openTrip(page, trip.title)
  await expect(page.getByText('Day 1', { exact: true })).toBeVisible()

  await test.step('write day 1', async () => {
    await page.getByLabel('Entry title').fill(ENTRY.title)
    await page.getByLabel('Miles').fill(ENTRY.miles)
    await page.getByLabel('Field notes').fill(ENTRY.notes)
    await page.getByLabel('Wildlife').fill(ENTRY.wildlife)
    await page.getByLabel('Wildlife').press('Enter')
    // A LarchBound user found by search becomes an amber chip, invited when the entry saves.
    await page.getByLabel('Companions').fill(companion.user.email)
    await expect(page.getByText('LarchBound user — will be invited')).toBeVisible()
    await page.getByLabel('Companions').press('Enter')
    await expect(page.getByText('Will send 1 collaboration invite on save')).toBeVisible()
  })

  await test.step('save it, which also invites the companion', async () => {
    const created = page.waitForResponse((res) => res.request().method() === 'POST' && res.url().endsWith('/api/journal-days'))
    const shared = page.waitForResponse((res) => res.request().method() === 'POST' && res.url().endsWith(`/api/trips/${trip._id}/share`))
    await page.getByRole('button', { name: 'Save entry' }).click()
    expect((await created).status()).toBe(201)
    expect((await shared).ok()).toBe(true)
    expect(await pendingInviteTo(companion, trip._id)).toBeDefined()
  })

  await test.step('everything is still there after a reload', async () => {
    await page.reload()
    await openTrip(page, trip.title)
    await expect(page.getByLabel('Entry title')).toHaveValue(ENTRY.title)
    await expect(page.getByLabel('Miles')).toHaveValue(ENTRY.miles)
    await expect(page.getByLabel('Field notes')).toHaveValue(ENTRY.notes)
    await expect(page.getByRole('button', { name: `Remove ${ENTRY.wildlife}` })).toBeVisible()
    await expect(page.getByRole('button', { name: `Remove ${companion.user.name}` })).toBeVisible()
  })
})

test('a journal entry needs field notes before it saves', async ({ loggedInPage: page, testUser }) => {
  const trip = await seedTrip(testUser)
  await openTrip(page, trip.title)

  await page.getByLabel('Entry title').fill(ENTRY.title)
  await page.getByRole('button', { name: 'Save entry' }).click()

  await expect(page.getByText('Write something before saving')).toBeVisible()
})

// Journal writes are owner-only on the server, so editors get the read-only view too.
for (const role of ['read', 'edit'] satisfies ShareRole[]) {
  test(`a collaborator with ${role} access sees the journal read-only`, async ({ request, pageAs }) => {
    const owner = await registerUser(request, 'Trip Owner')
    const member = await registerUser(request, 'Trail Buddy')
    const trip = await seedSharedTrip(owner, member, role)

    const page = await pageAs(member)
    await openTrip(page, trip.title)

    await expect(page.getByText('View only — only the trip owner can write the journal')).toBeVisible()
    await expect(page.getByLabel('Field notes')).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Save entry' })).toBeDisabled()
  })
}
