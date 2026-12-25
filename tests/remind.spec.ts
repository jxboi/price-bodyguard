import { expect, test, type Page } from '@playwright/test'

const reminderAt7 = "Me again. The fee climbs around 6. Order before then and you'll save around $9."

const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const message = (page: Page) => page.locator('.nudge-message')
const mainButton = (page: Page) => page.locator('.opening-screen .main-button')
const actionLabel = (page: Page) => page.locator('.action-label')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const remind = (page: Page) => page.getByRole('button', { name: 'Remind in 15 min' })
const gotIt = (page: Page) => page.getByRole('button', { name: 'Got it' })
const reply = (page: Page, text: string) => lockScreen(page).getByText(text, { exact: true })

async function setPlan(page: Page, day?: string, time?: string) {
  await mainButton(page).tap()
  for (const name of [day, time]) {
    if (name) await page.locator('.plan-screen').getByRole('radio', { name, exact: true }).tap()
  }
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
}

/** Skips from 5pm, or the hour given, to 5pm the next day, checking that nothing comes on the way. */
async function skipQuietlyToNextDay(page: Page, day: string, from = 5) {
  for (let hour = from + 1; hour <= 11; hour++) {
    await skip(page, hour === 11 ? `to ${day} 4pm` : `to ${hour}pm`)
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, 'to 5pm')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await setPlan(page)
  await skip(page, 'to 5pm')
})

test('"Remind in 15 min" replies, then the app comes back and says when', async ({ page }) => {
  await remind(page).tap()
  await expect(reply(page, 'Sure. Back at 5:15.')).toBeVisible()
  await expect(lockScreen(page).getByRole('button')).toHaveCount(0)
  await expect(lockScreen(page)).toBeHidden()
  await expect(mainButton(page)).toBeFocused()
  await expect(actionLabel(page)).toHaveText("I'll nudge you again at 5:15pm.")
})

test('the reminder comes at 5:15 with only "Got it", and nothing comes after it', async ({ page }) => {
  await remind(page).tap()
  await expect(lockScreen(page)).toBeHidden()
  await skip(page, '15 min')
  await expect(message(page)).toHaveText(reminderAt7)
  await expect(page.locator('.lock-time')).toHaveText('5:15')
  await expect(page.locator('.nudge-age')).toHaveText('now')
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Got it'])
  await expect(page.locator('.nudge')).toBeInViewport({ ratio: 1 })

  await gotIt(page).tap()
  await expect(reply(page, 'Nice. Enjoy your dinner.')).toBeVisible()
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  await expect(actionLabel(page)).toHaveText("Ordering later? I'll remind you in time.")
  await skipQuietlyToNextDay(page, 'Fri')
  await expect(lockScreen(page)).toBeHidden()
})

test('an unanswered reminder leaves when the fee climbs at 6pm', async ({ page }) => {
  await remind(page).tap()
  for (let quarter = 0; quarter < 3; quarter++) await skip(page, '15 min')
  await expect(page.locator('.lock-time')).toHaveText('5:45')
  await expect(page.locator('.nudge-age')).toHaveText('30 min ago')
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  await skipQuietlyToNextDay(page, 'Fri', 6)
  await expect(lockScreen(page)).toBeHidden()
})

test('skipping the clock mid-reply unfolds the reminder in its place', async ({ page }) => {
  await remind(page).tap()
  await expect(reply(page, 'Sure. Back at 5:15.')).toBeVisible()
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)))
  const heights = await page.evaluate(async () => {
    const heights: number[] = []
    document.querySelectorAll<HTMLElement>('.test-clock button')[0].click()
    for (let index = 0; index < 40; index++) {
      await new Promise(requestAnimationFrame)
      heights.push(document.querySelector('.nudge')!.getBoundingClientRect().height)
    }
    return heights
  })
  const end = heights.at(-1)!
  expect(heights.filter((height) => height > heights[0] + 1 && height < end - 1).length).toBeGreaterThan(2)
  await expect(message(page)).toHaveText(reminderAt7)
  await expect(page.locator('.nudge-reply')).toHaveCSS('opacity', '0')
  await expect(gotIt(page)).toBeVisible()
})

test('a reminder that would come too late is not offered', async ({ page }) => {
  for (const time of ['5:15', '5:30']) {
    await skip(page, '15 min')
    await expect(page.locator('.lock-time')).toHaveText(time)
    await expect(remind(page)).toBeVisible()
  }
  await skip(page, '15 min')
  await expect(remind(page)).toHaveCount(0)
  await expect(gotIt(page)).toBeVisible()
  const { button, card } = await page.evaluate(async () => {
    await Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
    const width = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().width
    return { button: width('.got-it'), card: width('.nudge') }
  })
  expect(button).toBeCloseTo(card, 0)
})

test('planning another day keeps the reminder, and both come', async ({ page }) => {
  await remind(page).tap()
  await expect(lockScreen(page)).toBeHidden()
  await setPlan(page, 'Friday')
  await expect(actionLabel(page)).toHaveText("Friday 7pm. I'll nudge you at 5pm.")
  await skip(page, '15 min')
  await expect(message(page)).toHaveText(reminderAt7)
  await gotIt(page).tap()
  await expect(lockScreen(page)).toBeHidden()
  await expect(actionLabel(page)).toHaveText("Friday 7pm. I'll nudge you at 5pm.")
  await skipQuietlyToNextDay(page, 'Fri')
  await expect(message(page)).toContainText('Hey, ordering at 7 tonight, right?')
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Remind in 15 min', 'Got it'])
})

test('a new time for tonight takes the place of the reminder', async ({ page }) => {
  await remind(page).tap()
  await expect(lockScreen(page)).toBeHidden()
  await setPlan(page, 'Thursday', '10pm')
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
})
