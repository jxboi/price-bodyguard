import { expect, test, type Page } from '@playwright/test'

const message = (time: number, range: string) =>
  `Hey, dinner at ${time} tonight, right? Delivery's cheap now, usually ${range}. Good time to order.`

const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const nudge = (page: Page) => page.locator('.nudge-message')
const mainButton = (page: Page) => page.locator('.opening-screen .main-button')
const actionLabel = (page: Page) => page.locator('.action-label')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

async function setPlan(page: Page, day: string, time: string) {
  await mainButton(page).tap()
  for (const name of [day, time]) {
    await page.locator('.plan-screen').getByRole('radio', { name, exact: true }).tap()
  }
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
}

/** Skips hour by hour, checking that nothing comes on the way or at the end. */
async function skipQuietly(page: Page, from: number, to: number) {
  for (let hour = from; hour <= to; hour++) {
    await skip(page, `to ${hour}pm`)
    await expect(lockScreen(page)).toBeHidden()
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a Thursday 10pm plan nudges at 10pm and not before, and claims no saving', async ({ page }) => {
  await setPlan(page, 'Thursday', '10pm')
  await expect(actionLabel(page)).toHaveText("Thursday 10pm. I'll nudge you then.")
  await skipQuietly(page, 5, 9)
  for (let quarter = 0; quarter < 3; quarter++) {
    await skip(page, '15 min')
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, '15 min')
  await expect(nudge(page)).toHaveText(message(10, '$4 to $6'))
  await expect(nudge(page)).not.toContainText('save')
  await expect(page.locator('.lock-time')).toHaveText('10:00')
  await expect(page.locator('.nudge-age')).toHaveText('now')
  await expect(page.locator('.nudge')).toBeInViewport({ ratio: 1 })
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Got it'])
})

test('"Got it" replies and ends the plan', async ({ page }) => {
  await setPlan(page, 'Thursday', '9pm')
  await skipQuietly(page, 5, 8)
  await skip(page, 'to 9pm')
  await expect(nudge(page)).toHaveText(message(9, '$5 to $7'))
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(lockScreen(page).getByText('Nice. Enjoy your dinner.', { exact: true })).toBeVisible()
  await expect(lockScreen(page)).toBeHidden()
  await expect(actionLabel(page)).toHaveText("Eating later? I'll remind you in time.")
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  await skipQuietly(page, 10, 10)
})

test('a plan for another day nudges on that day, with its own time and fee', async ({ page }) => {
  await setPlan(page, 'Friday', '9pm')
  await skipQuietly(page, 5, 10)
  await skip(page, 'to Fri 4pm')
  await skipQuietly(page, 5, 8)
  await skip(page, 'to 9pm')
  await expect(nudge(page)).toHaveText(message(9, '$6 to $10'))
  await expect(page.locator('.lock-date')).toHaveText('Friday 25 December')
})

test('a 5pm plan nudges at 5pm, and unanswered it leaves once 5:30 has passed', async ({ page }) => {
  await setPlan(page, 'Thursday', '5pm')
  await skip(page, 'to 5pm')
  await expect(nudge(page)).toHaveText(message(5, '$4 to $6'))
  await skip(page, '15 min')
  await skip(page, '15 min')
  await expect(page.locator('.nudge-age')).toHaveText('30 min ago')
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Got it'])
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  await skipQuietly(page, 6, 10)
})
