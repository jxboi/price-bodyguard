import { expect, test, type Page } from '@playwright/test'

const nudgeAt7 =
  "Hey, ordering at 7 tonight, right? Delivery's about to get expensive. Order before 6 and you'll save around $9."
const noPlan = "Ordering later? I'll remind you in time."

const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const message = (page: Page) => page.locator('.nudge-message')
const clock = (page: Page) => page.locator('.test-clock-time')
const actionLabel = (page: Page) => page.locator('.action-label')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const remind = (page: Page) => page.getByRole('button', { name: 'Remind in 15 min' })
const gotIt = (page: Page) => page.getByRole('button', { name: 'Got it' })

async function setPlan(page: Page, day?: string) {
  await page.locator('.opening-screen .main-button').tap()
  if (day) await page.locator('.plan-screen').getByRole('radio', { name: day, exact: true }).tap()
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
}

/** Skips hour by hour from 5pm to 10pm, checking that nothing comes. */
async function skipQuietlyTo10pm(page: Page) {
  for (let hour = 6; hour <= 10; hour++) {
    await skip(page, `to ${hour}pm`)
    await expect(lockScreen(page)).toBeHidden()
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('a plan set before a reload still nudges, once', async ({ page }) => {
  await setPlan(page)
  await page.reload()
  await expect(actionLabel(page)).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
  await expect(lockScreen(page)).toBeHidden()
  await skip(page, 'to 5pm')
  await expect(message(page)).toHaveText(nudgeAt7)

  await gotIt(page).tap()
  await page.reload()
  await expect(clock(page)).toHaveText('Thursday 5pm')
  await expect(lockScreen(page)).toBeHidden()
  await expect(actionLabel(page)).toHaveText(noPlan)
  await skipQuietlyTo10pm(page)
})

test('it survives closing the page and opening a new one', async ({ page, context }) => {
  await setPlan(page)
  await page.close()
  const next = await context.newPage()
  await next.goto('/')
  await skip(next, 'to 5pm')
  await expect(message(next)).toHaveText(nudgeAt7)
})

test('a nudge nobody has answered is still there after a reload', async ({ page }) => {
  await setPlan(page)
  await skip(page, 'to 5pm')
  await page.reload()
  await expect(message(page)).toHaveText(nudgeAt7)
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Remind in 15 min', 'Got it'])
})

test('a reminder on its way survives a reload, even mid-reply, and comes once', async ({ page }) => {
  await setPlan(page)
  await skip(page, 'to 5pm')
  await remind(page).tap()
  await expect(lockScreen(page).getByText('Sure. Back at 5:15.')).toBeVisible()
  await page.reload()
  await expect(lockScreen(page)).toBeHidden()
  await expect(actionLabel(page)).toHaveText("I'll nudge you again at 5:15pm.")
  await skip(page, '15 min')
  await expect(message(page)).toContainText('Me again. The fee climbs around 6.')

  await gotIt(page).tap()
  await page.reload()
  await expect(lockScreen(page)).toBeHidden()
  await skipQuietlyTo10pm(page)
})

test('a plan for another day and a reminder both survive', async ({ page }) => {
  await setPlan(page)
  await skip(page, 'to 5pm')
  await remind(page).tap()
  await expect(lockScreen(page)).toBeHidden()
  await setPlan(page, 'Friday')
  await page.reload()
  await skip(page, '15 min')
  await expect(message(page)).toContainText('Me again.')
  await gotIt(page).tap()
  await page.reload()
  await expect(actionLabel(page)).toHaveText("Friday 7pm. I'll nudge you at 5pm.")
  await skipQuietlyTo10pm(page)
  await skip(page, 'to Fri 4pm')
  await page.reload()
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('save around $11.')
})

test('"Start over" goes back to Thursday 4pm with no plan', async ({ page }) => {
  await setPlan(page)
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Start over' }).tap()
  await expect(clock(page)).toHaveText('Thursday 4pm')
  await expect(lockScreen(page)).toBeHidden()
  await expect(actionLabel(page)).toHaveText(noPlan)
  await skip(page, 'to 5pm')
  await expect(lockScreen(page)).toBeHidden()
})

for (const [what, stored] of [
  ['not JSON', 'nonsense'],
  ['a time with no prices', '{"time":10}'],
  ['a plan for no such day', '{"time":5280,"plan":{"day":"Someday","hour":19,"nudgeAt":5340}}'],
]) {
  test(`starts fresh when what was kept is unreadable: ${what}`, async ({ page }) => {
    await page.evaluate((text) => localStorage.setItem('price-bodyguard', text), stored)
    await page.reload()
    await expect(clock(page)).toHaveText('Thursday 4pm')
    await expect(actionLabel(page)).toHaveText(noPlan)
  })
}

test('works without storage', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Storage is off', 'SecurityError')
      },
    })
  })
  await page.reload()
  await setPlan(page)
  await skip(page, 'to 5pm')
  await expect(message(page)).toHaveText(nudgeAt7)
})
