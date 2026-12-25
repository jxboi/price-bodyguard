import { expect, test, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const plans = (page: Page) => page.locator('.plans-screen')
const line = (page: Page) => page.getByRole('button', { name: 'See your plans' })
const heading = (page: Page) => page.getByRole('heading', { name: 'Your plans' })
const cancel = (page: Page, plan: string) => page.getByRole('button', { name: `Cancel ${plan}`, exact: true })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true })
const notice = (page: Page) => page.locator('.undo-bar p')
const titles = (page: Page) => page.locator('.plan-title')
const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const noPlan = "Ordering later? I'll remind you in time."

/** Longer than a cancelled plan can be brought back. */
const afterUndo = { timeout: 9000 }

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function setPlan(page: Page, ...choices: string[]) {
  await opening(page).locator('.main-button').tap()
  await settle(page)
  for (const name of choices) await page.locator('.plan-screen').getByRole('radio', { name, exact: true }).tap()
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await settle(page)
}

async function openPlans(page: Page) {
  await line(page).tap()
  await settle(page)
}

/** Leaves a reminder for tonight and this plan in the list, and opens it. */
async function openReminderAndPlan(page: Page, ...choices: string[]) {
  await setPlan(page)
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await setPlan(page, ...choices)
  await openPlans(page)
}

/** Records the height and strength of the first row on every frame after a press. */
const recordRow = (page: Page, button: string) =>
  page.evaluate(async (button) => {
    const frames: { height: number; opacity: number }[] = []
    document.querySelector<HTMLElement>(button)!.click()
    for (let frame = 0; frame < 30; frame++) {
      const row = document.querySelector('.plan')
      frames.push({
        height: row?.getBoundingClientRect().height ?? 0,
        opacity: row ? Number(getComputedStyle(row).opacity) : 0,
      })
      await new Promise(requestAnimationFrame)
    }
    return frames
  }, button)

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a plan is cancelled at once and glides away, and Undo glides it back', async ({ page }) => {
  await setPlan(page)
  await openPlans(page)
  const full = (await page.locator('.plan').boundingBox())!.height
  for (const [button, direction] of [['.cancel-plan', -1], ['.undo-bar button', 1]] as const) {
    const heights = (await recordRow(page, button)).map(({ height }) => height)
    expect(heights.at(-1)).toBeCloseTo(direction === -1 ? 0 : full, 0)
    expect(heights.filter((height) => height > 1 && height < full - 1).length).toBeGreaterThan(2)
    for (let i = 1; i < heights.length; i++) expect((heights[i] - heights[i - 1]) * direction).toBeGreaterThanOrEqual(-0.1)
  }
  await expect(titles(page)).toHaveText(['Thursday 7pm'])
  await expect(undo(page)).toBeHidden()
  await skip(page, 'to 5pm')
  await expect(page.locator('.nudge-message')).toContainText('ordering at 7 tonight, right?')
})

test('with nothing left, the opening screen comes back once it is too late to undo', async ({ page }) => {
  await setPlan(page)
  await openPlans(page)
  await cancel(page, 'Thursday 7pm').tap()
  await settle(page)
  await expect(page.locator('.plan')).toHaveCount(0)
  await expect(notice(page)).toHaveText('Thursday 7pm cancelled.')
  await expect(heading(page)).toBeInViewport({ ratio: 1 })

  await expect(heading(page)).toBeHidden(afterUndo)
  await expect(opening(page).locator('.action-label')).toHaveText(noPlan)
  await expect(line(page)).toHaveCount(0)
  await expect(opening(page).locator('.main-button')).toBeFocused()

  await setPlan(page, 'Friday')
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Friday 7pm'])
  await expect(undo(page)).toBeHidden()
})

test('going back straight after cancelling works, and ends the chance to undo', async ({ page }) => {
  await setPlan(page)
  await openPlans(page)
  await cancel(page, 'Thursday 7pm').tap()
  await plans(page).getByRole('button', { name: 'Back' }).tap()
  await expect(opening(page).locator('.main-button')).toBeFocused()
  await expect(opening(page).locator('.action-label')).toHaveText(noPlan)
  await expect(undo(page)).toBeHidden()
})

test('a cancelled plan never nudges, after a reload during the undo too', async ({ page }) => {
  await setPlan(page)
  await openPlans(page)
  await cancel(page, 'Thursday 7pm').tap()
  await page.reload()
  await expect(opening(page).locator('.action-label')).toHaveText(noPlan)
  for (const to of ['to 5pm', '15 min', 'to 6pm', 'to 7pm']) {
    await skip(page, to)
    await expect(lockScreen(page)).toBeHidden()
  }
})

test('skipping the clock ends the chance to undo', async ({ page }) => {
  await setPlan(page)
  await openPlans(page)
  await cancel(page, 'Thursday 7pm').tap()
  await skip(page, 'to 5pm')
  await expect(undo(page)).toBeHidden()
  await expect(lockScreen(page)).toBeHidden()
  await expect(opening(page).locator('.main-button')).toBeInViewport({ ratio: 1 })
})

test('a reminder is cancelled the same way, and the other plan stays', async ({ page }) => {
  await openReminderAndPlan(page, 'Friday', '8pm')
  await cancel(page, 'tonight 7pm').tap()
  await settle(page)
  await expect(notice(page)).toHaveText('Tonight 7pm cancelled.')
  await expect(titles(page)).toHaveText(['Friday 8pm'])
  await undo(page).tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Tonight 7pm', 'Friday 8pm'])

  await cancel(page, 'tonight 7pm').tap()
  await expect(undo(page)).toBeHidden(afterUndo)
  await expect(heading(page)).toBeInViewport({ ratio: 1 })
  await page.reload()
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
  await expect(line(page)).toHaveAccessibleName("Friday 8pm. I'll nudge you at 5pm. See your plans")
})

test('two cancelled in a row come back together, on one line', async ({ page }) => {
  // The longest day name there is.
  await openReminderAndPlan(page, 'Wednesday', '10pm')
  await cancel(page, 'Wednesday 10pm').tap()
  await settle(page)
  const words = (await notice(page).boundingBox())!
  const button = (await undo(page).boundingBox())!
  expect(words.height).toBeLessThan(26)
  expect(words.x + words.width).toBeLessThan(button.x - 8)
  expect(button.x + button.width).toBeCloseTo(page.viewportSize()!.width - 24, 0)
  await cancel(page, 'tonight 7pm').tap()
  await settle(page)
  await expect(notice(page)).toHaveText('2 plans cancelled.')
  await undo(page).tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Tonight 7pm', 'Wednesday 10pm'])
})

test('a quick second tap does not cancel the plan that moves up', async ({ page }) => {
  await openReminderAndPlan(page, 'Friday', '8pm')
  const { x, y, width, height } = (await cancel(page, 'tonight 7pm').boundingBox())!
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await settle(page)
  await expect(notice(page)).toHaveText('Tonight 7pm cancelled.')
  await expect(titles(page)).toHaveText(['Friday 8pm'])
  await expect(heading(page)).toBeInViewport({ ratio: 1 })
})

test('it works by keyboard, and Undo waits while it has the focus', async ({ page }) => {
  await setPlan(page)
  await openPlans(page)
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(cancel(page, 'Thursday 7pm')).toBeFocused()
  await expect(page.locator('.cancel-plan span')).toHaveCSS('outline-style', 'solid')
  expect((await cancel(page, 'Thursday 7pm').boundingBox())!.height).toBeGreaterThanOrEqual(44)

  await page.keyboard.press('Enter')
  await settle(page)
  await expect(undo(page)).toBeFocused()
  await expect(undo(page)).toHaveAccessibleDescription('Thursday 7pm cancelled.')
  await expect(page.locator('.undo-bar button span')).toHaveCSS('outline-style', 'solid')
  expect((await undo(page).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await page.waitForTimeout(6500)
  await page.keyboard.press('Enter')
  await expect(cancel(page, 'Thursday 7pm')).toBeFocused()
  await expect(titles(page)).toHaveText(['Thursday 7pm'])
})

test('with less motion it only fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await setPlan(page)
  await openPlans(page)
  await page.evaluate(() => {
    const animated = new Set<string>()
    document.addEventListener('transitionrun', (event) => animated.add(event.propertyName))
    Object.assign(window, { animated })
  })
  await cancel(page, 'Thursday 7pm').tap()
  await settle(page)
  await undo(page).tap()
  await settle(page)
  const animated = await page.evaluate(() => [...(window as unknown as { animated: Set<string> }).animated])
  expect(animated).toContain('opacity')
  expect(animated.filter((property) => !['opacity', 'visibility'].includes(property))).toEqual([])
})
