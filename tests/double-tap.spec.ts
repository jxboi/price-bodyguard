import { expect, test, type Locator, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const planScreen = (page: Page) => page.locator('.plan-screen')
const feeLine = (page: Page) => page.locator('.add-fee')
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('price-bodyguard')!))

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

/** Two real taps on one spot. The second lands on whatever is there by then. */
async function doubleTap(page: Page, control: Locator, gap: number) {
  // On a small phone it can be further down.
  await control.scrollIntoViewIfNeeded()
  const { x, y, width, height } = (await control.boundingBox())!
  const spot = [x + width / 2, y + height / 2] as const
  await page.touchscreen.tap(...spot)
  await page.waitForTimeout(gap)
  await page.touchscreen.tap(...spot)
  await page.waitForTimeout(500)
  await settle(page)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

for (const gap of [60, 150, 250]) {
  test(`a second tap ${gap} ms after the first does nothing`, async ({ page }) => {
    // The main button gives way to "Nudge me", which would set a plan nobody asked for.
    await doubleTap(page, opening(page).locator('.main-button'), gap)
    await expect(planScreen(page)).not.toHaveAttribute('inert')
    expect((await stored(page)).plans).toEqual([])

    await doubleTap(page, planScreen(page).locator('.main-button'), gap)
    await expect(opening(page)).not.toHaveAttribute('inert')
    await expect(opening(page).locator('.main-button')).toBeFocused()
    expect((await stored(page)).plans).toHaveLength(1)

    await doubleTap(page, feeLine(page), gap)
    await expect(page.locator('.fee-seen-number')).toHaveText('$4')
    await doubleTap(page, page.getByRole('button', { name: 'Save fee' }), gap)
    await expect(opening(page)).not.toHaveAttribute('inert')
    await expect(feeLine(page)).toBeFocused()
    expect((await stored(page)).seen).toHaveLength(1)
  })
}

test('a tap elsewhere still turns the slide around, and the same spot works again soon after', async ({ page }) => {
  const button = (await opening(page).locator('.main-button').boundingBox())!
  const back = (await opening(page).locator('.area').boundingBox())!
  const tapButton = () => page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2)
  await tapButton()
  await page.waitForTimeout(200)
  await page.touchscreen.tap(back.x + 6, back.y + 12)
  await expect(opening(page)).not.toHaveAttribute('inert')
  await page.waitForTimeout(500)
  await tapButton()
  await expect(planScreen(page)).not.toHaveAttribute('inert')
  await page.waitForTimeout(500)
  await tapButton()
  await expect(opening(page)).not.toHaveAttribute('inert')
  expect((await stored(page)).plans).toHaveLength(1)
})
