import { expect, test, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const plans = (page: Page) => page.locator('.plans-screen')
const changing = (page: Page) => page.locator('.change-screen')
const line = (page: Page) => page.getByRole('button', { name: 'See your plans' })
const plansHeading = (page: Page) => page.getByRole('heading', { name: 'Your plans' })
const planHeading = (page: Page) => page.getByRole('heading', { name: 'When are you ordering?' })
const row = (page: Page) => page.getByRole('button', { name: /^Change (?!plan)/ })
const save = (page: Page) => page.getByRole('button', { name: 'Change plan', exact: true })
const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const message = (page: Page) => page.locator('.nudge-message')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function pick(page: Page, screen: string, choices: string[]) {
  await settle(page)
  for (const name of choices) await page.locator(screen).getByRole('radio', { name, exact: true }).tap()
}

async function setPlan(page: Page, ...choices: string[]) {
  await opening(page).locator('.main-button').tap()
  await pick(page, '.plan-screen', choices)
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await settle(page)
}

/** Opens the plan from the opening screen, picks these and saves. */
async function changePlan(page: Page, ...choices: string[]) {
  await line(page).tap()
  await settle(page)
  await row(page).tap()
  await pick(page, '.change-screen', choices)
  await save(page).tap()
  await settle(page)
}

async function expectPicked(page: Page, day: string, time: string) {
  await expect(changing(page).getByRole('radio', { name: day, exact: true })).toBeChecked()
  await expect(changing(page).getByRole('radio', { name: time, exact: true })).toBeChecked()
}

/** Checks the only plan in the list. */
async function expectPlan(page: Page, title: string, range: string, promise: string) {
  await expect(page.locator('.plan')).toHaveCount(1)
  await expect(page.locator('.plan-title')).toHaveText(title)
  await expect(page.locator('.plan-range')).toHaveText(range)
  await expect(page.locator('.plan-promise')).toHaveText(promise)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('tapping a plan opens it with its day and time picked', async ({ page }) => {
  await setPlan(page, 'Friday', '8pm')
  await line(page).tap()
  await row(page).tap()
  await expect(planHeading(page)).toBeInViewport({ ratio: 1 })
  await expect(planHeading(page)).toBeFocused()
  await expect(plansHeading(page)).toBeHidden()
  await expectPicked(page, 'Friday', '8pm')
  await expect(changing(page).locator('.plan-fee')).toHaveText('Usual fee, Friday 8pm $11 to $17')
  await settle(page)
  expect(await changing(page).evaluate((screen) => screen.scrollHeight <= screen.clientHeight)).toBe(true)
})

test('it slides forward, and back the other way, with the plans beside it', async ({ page }) => {
  const { width } = page.viewportSize()!
  await setPlan(page)
  await line(page).tap()
  await settle(page)
  for (const [button, direction] of [['.change-plan', -1], ['.change-screen .back', 1]] as const) {
    const frames = await page.evaluate(async (button) => {
      const lefts = () =>
        ['.plans-screen', '.change-screen'].map((screen) => document.querySelector(screen)!.getBoundingClientRect().left)
      const frames: number[][] = []
      document.querySelector<HTMLElement>(button)!.click()
      for (let frame = 0; frame < 40; frame++) {
        frames.push(lefts())
        await new Promise(requestAnimationFrame)
      }
      return frames
    }, button)
    expect(frames[0]).toEqual(direction === -1 ? [0, width] : [-width, 0])
    expect(frames.at(-1)).toEqual(direction === -1 ? [-width, 0] : [0, width])
    expect(frames.filter(([, left]) => left > 0.5 && left < width - 0.5).length).toBeGreaterThan(2)
    for (const [left, right] of frames) expect(right - left).toBeCloseTo(width, 0)
    for (let i = 1; i < frames.length; i++) {
      expect((frames[i][1] - frames[i - 1][1]) * direction).toBeGreaterThanOrEqual(0)
    }
  }
})

test('saving changes the plan, and it survives a reload', async ({ page }) => {
  await setPlan(page)
  await changePlan(page, 'Friday', '10pm')
  await expect(plansHeading(page)).toBeInViewport({ ratio: 1 })
  await expect(row(page)).toBeFocused()
  await expectPlan(page, 'Friday 10pm', '$6 to $8', "I'll nudge you then.")

  await page.reload()
  await expect(line(page)).toHaveAccessibleName("Friday 10pm. I'll nudge you then. See your plans")
  await line(page).tap()
  await expectPlan(page, 'Friday 10pm', '$6 to $8', "I'll nudge you then.")
})

test('the nudge comes for the new day, and not for the old one', async ({ page }) => {
  await setPlan(page)
  await changePlan(page, 'Friday', '8pm')
  await page.reload()
  for (const to of ['to 5pm', 'to 6pm', 'to 7pm', 'to 8pm', 'to 9pm', 'to 10pm', 'to Fri 4pm']) {
    await skip(page, to)
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('ordering at 8 tonight, right?')
  await expect(message(page)).toContainText('save around $8.')
})

test('the nudge comes for the new time, and not for the old one', async ({ page }) => {
  await setPlan(page)
  await changePlan(page, '9pm')
  await expectPlan(page, 'Thursday 9pm', '$5 to $7', "I'll nudge you then.")
  for (const to of ['to 5pm', 'to 6pm', 'to 7pm', 'to 8pm']) {
    await skip(page, to)
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, 'to 9pm')
  await expect(message(page)).toContainText('ordering at 9 tonight, right?')
})

test('going back leaves the plan as it was, and the next visit starts from it', async ({ page }) => {
  await setPlan(page)
  await line(page).tap()
  await row(page).tap()
  await pick(page, '.change-screen', ['Saturday', '6pm'])
  await changing(page).getByRole('button', { name: 'Back' }).tap()
  await expect(row(page)).toBeFocused()
  await settle(page)
  await expectPlan(page, 'Thursday 7pm', '$11 to $17', "I'll nudge you at 5pm.")
  await row(page).tap()
  await expectPicked(page, 'Thursday', '7pm')
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('ordering at 7 tonight, right?')
})

test('the screen for a new plan keeps its own choices', async ({ page }) => {
  await setPlan(page)
  await changePlan(page, 'Sunday', '6pm')
  await plans(page).getByRole('button', { name: 'Back' }).tap()
  await settle(page)
  await opening(page).locator('.main-button').tap()
  const screen = page.locator('.plan-screen')
  await expect(screen.getByRole('radio', { name: 'Thursday', exact: true })).toBeChecked()
  await expect(screen.getByRole('radio', { name: '7pm', exact: true })).toBeChecked()
  await expect(page.getByRole('button', { name: 'Nudge me', exact: true })).toBeVisible()
})

test('a reminder on its way cannot be tapped, and stays when another day is changed', async ({ page }) => {
  await setPlan(page)
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await line(page).tap()
  await expect(row(page)).toHaveCount(0)
  await expect(page.locator('.plan .forward-icon')).toHaveCount(0)
  await page.locator('.plan').tap()
  await expect(plansHeading(page)).toBeInViewport({ ratio: 1 })
  await plans(page).getByRole('button', { name: 'Back' }).tap()
  await settle(page)

  await setPlan(page, 'Friday', '8pm')
  await changePlan(page, 'Saturday')
  await expect(page.locator('.plan-title')).toHaveText(['Tonight 7pm', 'Saturday 8pm'])

  // Moved to tonight, it takes the place of the dinner the reminder was about.
  await row(page).tap()
  await pick(page, '.change-screen', ['Thursday', '9pm'])
  await save(page).tap()
  await expectPlan(page, 'Tonight 9pm', '$5 to $7', "I'll nudge you then.")
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
})

test('when the nudge comes while its plan is being changed, that ends', async ({ page }) => {
  await setPlan(page)
  await line(page).tap()
  await row(page).tap()
  await pick(page, '.change-screen', ['Friday'])
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('ordering at 7 tonight, right?')
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await expect(opening(page).locator('.main-button')).toBeFocused()
  await expect(planHeading(page)).toBeHidden()
  await expect(line(page)).toHaveCount(0)
})

test('it works by keyboard, and each plan is easy to tap', async ({ page }) => {
  await setPlan(page)
  await line(page).tap()
  await settle(page)
  expect((await row(page).boundingBox())!.height).toBeGreaterThanOrEqual(44)
  await expect(row(page)).toHaveAccessibleName('Change Thursday 7pm')
  await page.keyboard.press('Tab')
  await expect(row(page)).toBeFocused()
  await expect(page.locator('.plan-details')).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(planHeading(page)).toBeFocused()
  await save(page).focus()
  await page.keyboard.press('Enter')
  await expect(row(page)).toBeFocused()
  await settle(page)
  await expectPlan(page, 'Thursday 7pm', '$11 to $17', "I'll nudge you at 5pm.")
})

test('with less motion it fades over the plans instead of sliding', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await setPlan(page)
  await line(page).tap()
  await settle(page)
  const frames = await page.evaluate(async () => {
    const frames: { left: number; behind: string; opacity: number }[] = []
    document.querySelector<HTMLElement>('.change-plan')!.click()
    for (let frame = 0; frame < 30; frame++) {
      const over = document.querySelector('.change-screen')!
      const behind = getComputedStyle(document.querySelector('.plans-screen')!)
      frames.push({
        left: over.getBoundingClientRect().left,
        behind: `${behind.translate} ${behind.opacity}`,
        opacity: Number(getComputedStyle(over).opacity),
      })
      await new Promise(requestAnimationFrame)
    }
    return frames
  })
  expect(new Set(frames.map(({ left, behind }) => `${left} ${behind}`))).toEqual(new Set(['0 none 1']))
  expect(frames.filter(({ opacity }) => opacity > 0 && opacity < 1).length).toBeGreaterThan(2)
  expect(frames.at(-1)!.opacity).toBe(1)
})
