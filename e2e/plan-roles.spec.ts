import type { Page } from '@playwright/test'
import { expect, registerUser, test } from './fixtures'
import { isoDateFromToday } from './dates'
import { addDinner, expectAutosaved, importGpx, openStage, STAGE, WEATHER_NOTES_PLACEHOLDER } from './planWizard'
import { acceptInviteTo, inviteToTrip, seedTrip } from './trips'

const GPX_FIXTURE = 'e2e/fixtures/enchantments.gpx'
const PLANNED_ROUTE_FILE = /Planned Route\s*10\.4 mi · GPX/
const WEATHER_NOTE = 'Snow lingering above Aasgard Pass'
const OWNER_DINNER = { name: 'Pad thai', kcal: '720' }

// An upcoming trip still in planning, so it opens in the wizard. Inside the
// forecast window, so Weather shows the stubbed forecast.
const PLANNING_TRIP = {
  title: 'Enchantments',
  location: 'Alpine Lakes Wilderness, WA',
  startDate: isoDateFromToday(5),
  endDate: isoDateFromToday(7),
  status: 'planning',
}

function weatherNotes(page: Page) {
  return page.getByPlaceholder(WEATHER_NOTES_PLACEHOLDER)
}

function dayButton(page: Page, day: number) {
  return page.getByRole('button', { name: new RegExp(`^D${day}`) })
}

test('a viewer sees the plan without edit controls, and not the owner\'s meals', async ({ loggedInPage: page, testUser: owner, request, pageAs }) => {
  const viewer = await registerUser(request, 'Viewing Hiker')
  const trip = await seedTrip(owner, PLANNING_TRIP)

  await test.step('the owner writes a weather note and plans a dinner', async () => {
    await openStage(page, trip._id, STAGE.weather.n, STAGE.weather.heading)
    await expectAutosaved(page, () => weatherNotes(page).fill(WEATHER_NOTE))
    await openStage(page, trip._id, STAGE.food.n, STAGE.food.heading)
    await addDinner(page, 1, OWNER_DINNER)
    await expect(dayButton(page, 1)).toContainText(OWNER_DINNER.kcal)
  })

  await inviteToTrip(owner, trip._id, viewer, 'read')
  await acceptInviteTo(viewer, trip._id)
  const viewerPage = await pageAs(viewer)

  await test.step('Route — no import', async () => {
    await openStage(viewerPage, trip._id, STAGE.route.n, STAGE.route.heading)
    await expect(viewerPage.getByRole('button', { name: 'Import .gpx' })).toBeHidden()
  })

  await test.step('Weather — the owner\'s note, read-only', async () => {
    await openStage(viewerPage, trip._id, STAGE.weather.n, STAGE.weather.heading)
    await expect(weatherNotes(viewerPage)).toHaveValue(WEATHER_NOTE)
    await expect(weatherNotes(viewerPage)).toBeDisabled()
  })

  await test.step('Permits — can\'t mark the trip permit-free', async () => {
    await openStage(viewerPage, trip._id, STAGE.permits.n, STAGE.permits.heading)
    await expect(viewerPage.getByText('No permits added yet.')).toBeVisible()
    await expect(viewerPage.getByRole('button', { name: 'Mark as permit-free →' })).toBeHidden()
  })

  await test.step('Food — their own (empty) plan, and the shared bear-can choice locked', async () => {
    await openStage(viewerPage, trip._id, STAGE.food.n, STAGE.food.heading)
    await expect(dayButton(viewerPage, 1)).toBeVisible()
    await expect(dayButton(viewerPage, 1)).not.toContainText(OWNER_DINNER.kcal)
    await expect(viewerPage.getByText(OWNER_DINNER.name)).toBeHidden()
    await expect(viewerPage.getByRole('button', { name: 'Required' })).toBeDisabled()
  })
})

test('an editor\'s Route edit and the owner\'s Weather edit, made at the same time, both survive', async ({ loggedInPage: page, testUser: owner, request, pageAs }) => {
  const editor = await registerUser(request, 'Editing Hiker')
  const trip = await seedTrip(owner, PLANNING_TRIP)
  await inviteToTrip(owner, trip._id, editor, 'edit')
  await acceptInviteTo(editor, trip._id)
  const editorPage = await pageAs(editor)

  // Both load the plan before either edits, so each saves on top of a stale copy.
  await openStage(page, trip._id, STAGE.weather.n, STAGE.weather.heading)
  await openStage(editorPage, trip._id, STAGE.route.n, STAGE.route.heading)

  await expectAutosaved(editorPage, () => importGpx(editorPage, GPX_FIXTURE))
  await expectAutosaved(page, () => weatherNotes(page).fill(WEATHER_NOTE))

  await openStage(page, trip._id, STAGE.route.n, STAGE.route.heading)
  await expect(page.getByRole('complementary').filter({ hasText: 'This stage' })).toContainText(PLANNED_ROUTE_FILE)
  await openStage(editorPage, trip._id, STAGE.weather.n, STAGE.weather.heading)
  await expect(weatherNotes(editorPage)).toHaveValue(WEATHER_NOTE)
})

test('group gear added by the owner can be taken over by an editor, and both see who carries it', async ({ loggedInPage: page, testUser: owner, request, pageAs }) => {
  const editor = await registerUser(request, 'Editing Hiker')
  const trip = await seedTrip(owner, PLANNING_TRIP)
  await inviteToTrip(owner, trip._id, editor, 'edit')
  await acceptInviteTo(editor, trip._id)

  await test.step('the owner adds bear spray to the group gear, carrying it themselves', async () => {
    await openStage(page, trip._id, STAGE.gear.n, STAGE.gear.heading)
    await page.getByRole('tab', { name: 'Party' }).click()
    await page.getByRole('button', { name: '+ Something else' }).click()
    const form = page.getByRole('form', { name: 'Add group gear' })
    await form.getByLabel('Name').fill('Bear spray')
    await form.getByLabel(/Weight/).fill('8')
    await expectAutosaved(page, () => form.getByRole('button', { name: 'Add' }).click())
    await expect(page.getByRole('radio', { name: 'You' })).toBeChecked()
  })

  const editorPage = await pageAs(editor)
  await test.step('the editor takes it over', async () => {
    await openStage(editorPage, trip._id, STAGE.gear.n, STAGE.gear.heading)
    await editorPage.getByRole('tab', { name: 'Party' }).click()
    const carriers = editorPage.getByRole('radiogroup', { name: 'Who carries Bear spray' })
    await expect(carriers.getByRole('radio', { name: owner.user.name })).toBeChecked()
    await expectAutosaved(editorPage, () => carriers.getByRole('radio', { name: 'You' }).click())
  })

  await test.step('the owner sees the editor carrying it', async () => {
    await page.reload()
    await page.getByRole('tab', { name: 'Party' }).click()
    const carriers = page.getByRole('radiogroup', { name: 'Who carries Bear spray' })
    await expect(carriers.getByRole('radio', { name: editor.user.name })).toBeChecked()
    await expect(page.getByRole('img', { name: new RegExp(`^${editor.user.name}: 0\\.5 lb`) })).toBeVisible()
  })
})
