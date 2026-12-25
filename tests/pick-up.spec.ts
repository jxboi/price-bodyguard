import { expect, test, type Page } from '@playwright/test'

const plan = (page: Page) => page.locator('.plan-screen')
const option = (page: Page, name: string) => plan(page).getByRole('radio', { name, exact: true })
const offer = (page: Page) => page.getByRole('button', { name: /^Or eat at/ })
const pickUp = (page: Page) => page.getByText('Or pick it up yourself, no delivery fee', { exact: true })
const fee = (page: Page) => page.getByRole('heading', { level: 2 })
const promise = (page: Page) => page.locator('.promise')

// Every time at $10 or more in docs/first-slice.md.
const expensive: Record<string, string[]> = {
  Monday: ['7pm'],
  Tuesday: ['7pm'],
  Wednesday: ['6pm', '7pm'],
  Thursday: ['6pm', '7pm', '8pm'],
  Friday: ['6pm', '7pm', '8pm'],
  Saturday: ['6pm', '7pm', '8pm'],
  Sunday: ['6pm', '7pm', '8pm'],
}

/** Where every part of the plan screen is, and whether it scrolls. */
const layout = (page: Page) =>
  plan(page).evaluate((screen) => ({
    tops: [...screen.children].map((child) => Math.round(child.getBoundingClientRect().top - screen.getBoundingClientRect().top)),
    overflow: screen.scrollHeight - screen.clientHeight,
  }))

const openPlan = async (page: Page) => {
  await page.locator('.opening-screen .main-button').tap()
  await expect(page.getByRole('heading', { name: 'When are you ordering?' })).toBeInViewport({ ratio: 1 })
}

const skipHour = (page: Page) => page.getByRole('button', { name: /^Skip to/ }).tap()

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('it shows on one line for every expensive time and no other, and nothing moves', async ({ page }) => {
  await openPlan(page)
  const right = page.viewportSize()!.width - 24
  const before = await layout(page)
  expect(before.overflow).toBe(0)
  for (const [day, times] of Object.entries(expensive)) {
    await option(page, day).tap()
    for (const time of ['5pm', '6pm', '7pm', '8pm', '9pm', '10pm']) {
      await option(page, time).tap()
      if (times.includes(time)) {
        await expect(pickUp(page)).toBeVisible()
        const box = (await pickUp(page).boundingBox())!
        expect(box.x).toBe(24)
        expect(box.x + box.width).toBeLessThanOrEqual(right)
        expect(await pickUp(page).evaluate((text) => text.getClientRects().length)).toBe(1)
      } else {
        await expect(page.locator('.pick-up')).toBeHidden()
      }
      expect(await layout(page)).toEqual(before)
    }
  }
})

test('it only informs: tapping it changes nothing', async ({ page }) => {
  await openPlan(page)
  await pickUp(page).tap()
  await expect(option(page, '7pm')).toBeChecked()
  await expect(fee(page)).toHaveText('Usual fee, Thursday 7pm $11 to $17')
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm, while it's $4 to $6.")
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(page.getByText("Thursday 7pm. I'll nudge you at 5pm.", { exact: true })).toBeInViewport({ ratio: 1 })
})

test('from 5pm on, the offer and the plan say whether they mean tonight or next week', async ({ page }) => {
  await skipHour(page)
  await openPlan(page)
  await expect(fee(page)).toHaveText('Usual fee, next Thursday 7pm $11 to $17')
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm next Thursday.")
  await expect(offer(page)).toHaveText('Or eat at 9pm tonight, usually $5 to $7')

  // 5pm has gone too, so this offer keeps the day.
  await option(page, '6pm').tap()
  await expect(offer(page)).toHaveText('Or eat at 5pm, usually $4 to $6')

  // Picking the bar by hand says it as well.
  await option(page, '9pm').tap()
  await expect(fee(page)).toHaveText('Usual fee, tonight 9pm $5 to $7')

  // Another day is never in doubt.
  await option(page, 'Friday').tap()
  await option(page, '7pm').tap()
  await expect(fee(page)).toHaveText('Usual fee, Friday 7pm $14 to $20')
  await expect(offer(page)).toHaveText('Or eat at 9pm, usually $6 to $10')

  await option(page, 'Thursday').tap()
  await offer(page).tap()
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(page.getByText("Tonight 9pm. I'll nudge you then.", { exact: true })).toBeInViewport({ ratio: 1 })
})

test('the longest offer tonight fits on one line', async ({ page }) => {
  // Thursday 4pm to Friday 5pm.
  for (let hour = 0; hour < 8; hour++) await skipHour(page)
  await openPlan(page)
  await expect(offer(page)).toHaveText('Or eat at 9pm tonight, usually $6 to $10')
  const box = (await offer(page).boundingBox())!
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width - 24)
})
