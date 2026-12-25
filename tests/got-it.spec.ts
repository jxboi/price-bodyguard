import { expect, test, type Page } from '@playwright/test'

const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const reply = (page: Page) => lockScreen(page).getByText('Nice. Enjoy your dinner.', { exact: true })
const mainButton = (page: Page) => page.locator('.opening-screen .main-button')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const gotIt = (page: Page) => page.getByRole('button', { name: 'Got it' })

/** Sets a plan for tonight at 7pm, or for another day. */
async function setPlan(page: Page, day?: string) {
  await mainButton(page).tap()
  if (day) await page.locator('.plan-screen').getByRole('radio', { name: day, exact: true }).tap()
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await setPlan(page)
  await skip(page, 'to 5pm')
})

test('"Got it" replies on one line in place of the message, then the app comes back', async ({ page }) => {
  await gotIt(page).tap()
  await expect(reply(page)).toBeVisible()
  await expect(lockScreen(page).getByRole('button')).toHaveCount(0)
  await expect(page.locator('.nudge')).toBeFocused()
  const { lines, width, room } = await reply(page).evaluate((words) => {
    const range = document.createRange()
    range.selectNodeContents(words)
    const { width } = range.getBoundingClientRect()
    return { lines: range.getClientRects().length, width, room: words.clientWidth }
  })
  expect(lines).toBe(1)
  expect(width).toBeLessThanOrEqual(room)

  await expect(lockScreen(page)).toBeHidden()
  await expect(mainButton(page)).toBeFocused()
  await expect(page.locator('.action-label')).toHaveText("Ordering later? I'll remind you in time.")
})

test('after "Got it", nothing nudges for that plan again', async ({ page }) => {
  await gotIt(page).tap()
  await expect(reply(page)).toBeVisible()
  // Skipping ends the reply early, and the plan stays ended.
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  for (let hour = 6; hour <= 10; hour++) {
    await skip(page, `to ${hour}pm`)
    await expect(lockScreen(page)).toBeHidden()
  }
})

test('the next plan nudges with its own message, not the last reply', async ({ page }) => {
  await gotIt(page).tap()
  await expect(lockScreen(page)).toBeHidden()
  await setPlan(page, 'Friday')
  for (let hour = 6; hour <= 10; hour++) await skip(page, `to ${hour}pm`)
  await skip(page, 'to Fri 4pm')
  await skip(page, 'to 5pm')
  await expect(page.locator('.nudge-message')).toContainText('save around $11.')
  await expect(gotIt(page)).toBeVisible()
  await expect(reply(page)).toHaveCount(0)
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the nudge folds down to the reply, or only fades with less motion (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await expect(gotIt(page)).toBeVisible()
    const frames = await page.evaluate(async () => {
      const nudge = document.querySelector('.nudge')!
      // Let its arrival finish first.
      await Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
      const before = nudge.getBoundingClientRect().height
      document.querySelector<HTMLElement>('.got-it')!.click()
      const frames = [{ height: before, opacity: 0 }]
      for (let index = 0; index < 40; index++) {
        await new Promise(requestAnimationFrame)
        const { height } = nudge.getBoundingClientRect()
        frames.push({ height, opacity: Number(getComputedStyle(nudge.querySelector('.nudge-reply')!).opacity) })
      }
      return frames
    })
    const start = frames[0].height
    const end = frames.at(-1)!
    expect(end.opacity).toBe(1)
    expect(end.height).toBeLessThan(start - 80)
    expect(frames.filter(({ opacity }) => opacity > 0 && opacity < 1).length).toBeGreaterThan(2)
    const between = frames.filter(({ height }) => height < start - 1 && height > end.height + 1).length
    if (reducedMotion === 'reduce') expect(between).toBe(0)
    else expect(between).toBeGreaterThan(2)
  })
}
