import { expect, test, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const plans = (page: Page) => page.locator('.plans-screen')
const line = (page: Page) => page.getByRole('button', { name: 'See your plans' })
const heading = (page: Page) => page.getByRole('heading', { name: 'Your plans' })
const feeHeading = (page: Page) => page.getByRole('heading', { name: 'Usual delivery fee right now' })
const rows = (page: Page) => plans(page).getByRole('listitem')
const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function setPlan(page: Page, day?: string, time?: string) {
  await opening(page).locator('.main-button').tap()
  await settle(page)
  for (const choice of [day, time]) {
    if (choice) await page.locator('.plan-screen').getByRole('radio', { name: choice, exact: true }).tap()
  }
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await settle(page)
}

/** Asks for a reminder at 5pm and waits for the app to come back. */
async function askForReminder(page: Page) {
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
}

const expectRow = async (page: Page, index: number, title: string, range: string, promise: string) => {
  const row = rows(page).nth(index)
  await expect(row.locator('.plan-title')).toHaveText(title)
  await expect(row.locator('.plan-range')).toHaveText(range)
  await expect(row.locator('.plan-promise')).toHaveText(promise)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('the line about a plan opens the plans, and the back arrow returns', async ({ page }) => {
  await expect(line(page)).toHaveCount(0)
  await expect(opening(page).locator('.forward-icon')).toHaveCSS('opacity', '0')
  await setPlan(page)
  await expect(opening(page).locator('.forward-icon')).toHaveCSS('opacity', '1')

  await line(page).tap()
  await expect(heading(page)).toBeInViewport({ ratio: 1 })
  await expect(feeHeading(page)).toBeHidden()
  await expect(plans(page).getByText('Sample prices')).toBeInViewport({ ratio: 1 })
  await expect(rows(page)).toHaveCount(1)
  await expectRow(page, 0, 'Thursday 7pm', '$11 to $17', "I'll nudge you at 5pm.")

  await plans(page).getByRole('button', { name: 'Back' }).tap()
  await expect(feeHeading(page)).toBeInViewport({ ratio: 1 })
  await expect(heading(page)).toBeHidden()
})

test('it slides forward, and back the other way', async ({ page }) => {
  const { width } = page.viewportSize()!
  await setPlan(page)
  for (const [button, direction] of [['.see-plans', -1], ['.plans-screen .back', 1]] as const) {
    const lefts = await page.evaluate(async (button) => {
      const screen = document.querySelector('.plans-screen')!
      const lefts: number[] = []
      document.querySelector<HTMLElement>(button)!.click()
      for (let frame = 0; frame < 40; frame++) {
        lefts.push(screen.getBoundingClientRect().left)
        await new Promise(requestAnimationFrame)
      }
      return lefts
    }, button)
    expect(lefts[0]).toBe(direction === -1 ? width : 0)
    expect(lefts.at(-1)).toBe(direction === -1 ? 0 : width)
    expect(lefts.filter((left) => left > 0.5 && left < width - 0.5).length).toBeGreaterThan(2)
    for (let i = 1; i < lefts.length; i++) expect((lefts[i] - lefts[i - 1]) * direction).toBeGreaterThanOrEqual(0)
  }
})

test('a plan where waiting is fine says so', async ({ page }) => {
  await setPlan(page, 'Thursday', '10pm')
  await line(page).tap()
  await expectRow(page, 0, 'Thursday 10pm', '$4 to $6', "I'll nudge you then.")
  await skip(page, 'to 5pm')
  await expectRow(page, 0, 'Tonight 10pm', '$4 to $6', "I'll nudge you then.")
})

test('a reminder on its way is listed with a plan for another day, after a reload too', async ({ page }) => {
  await setPlan(page)
  await askForReminder(page)
  await setPlan(page, 'Friday', '8pm')
  await page.reload()
  await line(page).tap()
  await expect(rows(page)).toHaveCount(2)
  await expectRow(page, 0, 'Tonight 7pm', '$11 to $17', "I'll nudge you again at 5:15pm.")
  await expectRow(page, 1, 'Friday 8pm', '$11 to $17', "I'll nudge you at 5pm.")

  // The reminder comes, and only Friday is left, on the screen the user was on.
  await skip(page, '15 min')
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await expect(heading(page)).toBeFocused()
  await expect(page.locator('.plan')).toHaveCount(1)
  await expectRow(page, 0, 'Friday 8pm', '$11 to $17', "I'll nudge you at 5pm.")
})

test('this week and next week can be told apart', async ({ page }) => {
  await setPlan(page)
  await askForReminder(page)
  await setPlan(page)
  await line(page).tap()
  await expectRow(page, 0, 'Tonight 7pm', '$11 to $17', "I'll nudge you again at 5:15pm.")
  await expectRow(page, 1, 'Next Thursday 7pm', '$11 to $17', "I'll nudge you at 5pm.")
})

test('when nothing is left the app is back on the opening screen', async ({ page }) => {
  await setPlan(page)
  await line(page).tap()
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await expect(feeHeading(page)).toBeInViewport({ ratio: 1 })
  await expect(opening(page).locator('.main-button')).toBeFocused()
  await expect(line(page)).toHaveCount(0)
  await expect(page.locator('.plan')).toHaveCount(0)

  // Setting a new plan comes back here, not to the plans.
  await setPlan(page, 'Friday')
  await expect(feeHeading(page)).toBeInViewport({ ratio: 1 })
})

test('the line about the plan does not move when it can be tapped, and never wraps', async ({ page }) => {
  const words = opening(page).locator('.action-label p')
  const before = (await words.boundingBox())!
  for (const [day, time] of [['Wednesday', '10pm'], ['Wednesday', '7pm'], ['Thursday', '7pm']]) {
    await setPlan(page, day, time)
    const { x, y, width, height } = (await words.boundingBox())!
    expect([x, y, height]).toEqual([before.x, before.y, before.height])
    const icon = (await opening(page).locator('.forward-icon').boundingBox())!
    expect(x + width).toBeLessThan(icon.x - 4)
    expect(icon.x + icon.width).toBeCloseTo(page.viewportSize()!.width - 24, 0)
    expect((await line(page).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
})

test('every plan fits on two lines inside the text edges', async ({ page }) => {
  await setPlan(page)
  await askForReminder(page)
  // The longest day name there is, as next week's.
  await setPlan(page, 'Wednesday', '10pm')
  await line(page).tap()
  await settle(page)
  for (const text of await plans(page).locator('.plan-title, .plan-range, .plan-promise').all()) {
    const { x, width, height } = (await text.boundingBox())!
    expect(height).toBeLessThan(26)
    expect(x).toBeGreaterThanOrEqual(23.9)
    expect(x + width).toBeLessThanOrEqual(page.viewportSize()!.width - 23.9)
  }
  expect(await plans(page).evaluate((screen) => screen.scrollWidth <= screen.clientWidth)).toBe(true)
})

test('it works by keyboard, with focus following the move', async ({ page }) => {
  await setPlan(page)
  await expect(line(page)).toHaveAccessibleName("Thursday 7pm. I'll nudge you at 5pm. See your plans")
  await opening(page).locator('.main-button').focus()
  await page.keyboard.press('Shift+Tab')
  await expect(line(page)).toBeFocused()
  await expect(page.locator('.action-label')).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(heading(page)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await expect(line(page)).toBeFocused()
})

test('with less motion it fades instead of sliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await setPlan(page)
  await page.evaluate(() => {
    const animated = new Set<string>()
    document.addEventListener('transitionrun', (event) => animated.add(event.propertyName))
    Object.assign(window, { animated })
  })
  await line(page).tap()
  await settle(page)
  await skip(page, 'to 5pm')
  await settle(page)
  const animated = await page.evaluate(() => [...(window as unknown as { animated: Set<string> }).animated])
  expect(animated).toContain('opacity')
  expect(animated.filter((property) => !['opacity', 'visibility', 'color', 'background-color'].includes(property))).toEqual([])
})
