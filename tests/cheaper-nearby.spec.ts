import { expect, test, type Page } from '@playwright/test'

const option = (page: Page, name: string) => page.locator('.plan-screen').getByRole('radio', { name, exact: true })
const offer = (page: Page) => page.getByRole('button', { name: /^Or eat at/ })
const fee = (page: Page) => page.getByRole('heading', { level: 2 })
const promise = (page: Page) => page.locator('.promise')

// The offer for every expensive time, worked out by hand from docs/first-slice.md:
// the closest time that is not expensive and at least $3 cheaper, the later one if two are as close.
const offers: Record<string, Record<string, string>> = {
  Monday: { '7pm': '8pm, usually $6 to $10' },
  Tuesday: { '7pm': '8pm, usually $6 to $10' },
  Wednesday: { '6pm': '5pm, usually $4 to $6', '7pm': '8pm, usually $7 to $11' },
  Thursday: { '6pm': '5pm, usually $4 to $6', '7pm': '9pm, usually $5 to $7', '8pm': '9pm, usually $5 to $7' },
  Friday: { '6pm': '5pm, usually $5 to $7', '7pm': '9pm, usually $6 to $10', '8pm': '9pm, usually $6 to $10' },
  Saturday: { '6pm': '5pm, usually $6 to $8', '7pm': '9pm, usually $6 to $10', '8pm': '9pm, usually $6 to $10' },
  Sunday: { '6pm': '5pm, usually $6 to $8', '7pm': '9pm, usually $6 to $8', '8pm': '9pm, usually $6 to $8' },
}

/** Where everything but the offer is on the phone, and whether the screen scrolls. */
const layout = (page: Page) =>
  page.locator('.plan-screen').evaluate((screen) => ({
    tops: [...screen.children].filter((child) => !child.matches('.offer')).map((child) => Math.round(child.getBoundingClientRect().top - screen.getBoundingClientRect().top)),
    overflow: screen.scrollHeight - screen.clientHeight,
  }))

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('button', { name: 'Nudge me before it climbs' }).tap()
  await expect(page.getByRole('heading', { name: 'When are you ordering?' })).toBeInViewport({ ratio: 1 })
})

test('every expensive time has an offer on one line, and no other time does', async ({ page }) => {
  const right = page.viewportSize()!.width - 24
  const before = await layout(page)
  expect(before.overflow).toBe(0)
  for (const [day, expensive] of Object.entries(offers)) {
    await option(page, day).tap()
    for (const time of ['5pm', '6pm', '7pm', '8pm', '9pm', '10pm']) {
      await option(page, time).tap()
      if (expensive[time]) {
        await expect(offer(page)).toHaveText(`Or eat at ${expensive[time]}`)
        const box = (await offer(page).boundingBox())!
        expect(box.x).toBe(24)
        expect(box.x + box.width).toBeLessThanOrEqual(right)
        expect(box.height).toBeGreaterThanOrEqual(44)
        expect(await offer(page).locator('.cross-fade > :not(.leaving)').evaluate((text) => text.getClientRects().length)).toBe(1)
      } else {
        await expect(offer(page)).toHaveCount(0)
        await expect(page.locator('.offer')).toBeHidden()
      }
      expect(await layout(page)).toEqual(before)
    }
  }
})

test('tapping it picks that time, and the plan and its nudge follow', async ({ page }) => {
  await offer(page).tap()
  await expect(option(page, '9pm')).toBeChecked()
  await expect(option(page, '9pm')).toBeFocused()
  await expect(option(page, 'Thursday')).toBeChecked()
  await expect(fee(page)).toHaveText('Usual fee, Thursday 9pm $5 to $7')
  await expect(promise(page)).toHaveText("Cheap by then. I'll nudge you when it's time.")
  await expect(page.locator('.offer')).toBeHidden()

  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(page.getByText("Thursday 9pm. I'll nudge you then.", { exact: true })).toBeInViewport({ ratio: 1 })
})

test('a double tap picks the offered time once', async ({ page }) => {
  const box = (await offer(page).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.touchscreen.tap(x, y)
  await page.touchscreen.tap(x, y)
  await expect(fee(page)).toHaveText('Usual fee, Thursday 9pm $5 to $7')
})

test('the keyboard reaches it after the times, with a visible focus', async ({ page }) => {
  await option(page, '7pm').focus()
  await page.keyboard.press('Tab')
  await expect(offer(page)).toBeFocused()
  await expect(offer(page).locator('.cross-fade')).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(option(page, '9pm')).toBeFocused()
  await expect(option(page, '9pm')).toBeChecked()

  // With no offer, the next stop is the button.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Nudge me', exact: true })).toBeFocused()
})

test('it fades away instead of snapping', async ({ page }) => {
  const strengths = await offer(page).evaluate(async (button: HTMLElement) => {
    const words = button.querySelector('.cross-fade > *')!
    button.click()
    const seen: number[] = []
    for (let index = 0; index < 40 && words.isConnected; index++) {
      await new Promise(requestAnimationFrame)
      if (getComputedStyle(words).visibility === 'visible') seen.push(Number(getComputedStyle(words).opacity))
    }
    return seen
  })
  expect(strengths.filter((strength) => strength > 0.05 && strength < 0.95).length).toBeGreaterThan(2)
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the offer stays on the left text edge while its words change, motion: ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    // From 5pm on, Thursday's offer says "tonight" and is much longer than Friday's.
    await page.getByRole('button', { name: 'Skip to 5pm' }).tap()
    await expect(offer(page)).toContainText('tonight')
    await expect(page.locator('.offer .leaving')).toHaveCount(0)
    for (const day of ['Friday', 'Thursday']) {
      const frames = await page.evaluate(async (day) => {
        const frames: number[][] = []
        document.querySelector<HTMLElement>(`.plan-screen input[aria-label="${day}"]`)!.click()
        for (let frame = 0; frame < 30; frame++) {
          frames.push(
            [...document.querySelectorAll('.offer .cross-fade > *')].map((words) => {
              const range = document.createRange()
              range.selectNodeContents(words)
              return range.getBoundingClientRect().left
            }),
          )
          await new Promise(requestAnimationFrame)
        }
        return frames
      }, day)
      // Both the old and the new words were there for part of it.
      expect(frames.some((lefts) => lefts.length === 2)).toBe(true)
      for (const left of frames.flat()) expect(left).toBeCloseTo(24, 0)
    }
  })
}
