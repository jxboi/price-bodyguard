import { expect, test, type Page } from '@playwright/test'

const message = (time: number, range: string) =>
  `Hey, ordering at ${time} tonight, right? Delivery's cheap now, usually ${range}. Good time to order.`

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
  await expect(actionLabel(page)).toHaveText("Ordering later? I'll remind you in time.")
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

test('with no climb to come, an unanswered nudge leaves after its own hour', async ({ page }) => {
  await setPlan(page, 'Thursday', '9pm')
  await skipQuietly(page, 5, 8)
  await skip(page, 'to 9pm')
  for (let quarter = 0; quarter < 3; quarter++) await skip(page, '15 min')
  await expect(page.locator('.nudge-age')).toHaveText('45 min ago')
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
})

test('a 5pm plan nudges at 5pm, and unanswered it leaves when the fee climbs at 6pm', async ({ page }) => {
  await setPlan(page, 'Thursday', '5pm')
  await skip(page, 'to 5pm')
  await expect(nudge(page)).toHaveText(message(5, '$4 to $6'))
  for (let quarter = 0; quarter < 3; quarter++) await skip(page, '15 min')
  await expect(page.locator('.nudge-age')).toHaveText('45 min ago')
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Got it'])
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  await skipQuietly(page, 7, 10)
})
