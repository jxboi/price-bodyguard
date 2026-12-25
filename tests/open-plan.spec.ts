import { expect, test, type Page } from '@playwright/test'

const openButton = (page: Page) => page.getByRole('button', { name: 'Nudge me before it climbs' })
const back = (page: Page) => page.getByRole('button', { name: 'Back' })
const planHeading = (page: Page) => page.getByRole('heading', { name: 'When are you ordering?' })
const feeHeading = (page: Page) => page.getByRole('heading', { name: 'Usual delivery fee right now' })

/** Clicks a button and records where both screens are, on every frame, until they stop. */
const recordMove = (page: Page, button: string) =>
  page.evaluate(async (button) => {
    const opening = document.querySelector('.opening-screen')!
    const plan = document.querySelector('.plan-screen')!
    const frames: { opening: number; plan: number; opacity: number; bothVisible: boolean }[] = []
    document.querySelector<HTMLElement>(button)!.click()
    for (let index = 0; index < 40; index++) {
      frames.push({
        opening: opening.getBoundingClientRect().left,
        plan: plan.getBoundingClientRect().left,
        opacity: Number(getComputedStyle(plan).opacity),
        bothVisible: [opening, plan].every((screen) => getComputedStyle(screen).visibility === 'visible'),
      })
      await new Promise(requestAnimationFrame)
    }
    return frames
  }, button)

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('the main button is in view, full width, without an icon', async ({ page }) => {
  const { width, height } = page.viewportSize()!
  const button = openButton(page)
  await expect(button).toBeInViewport({ ratio: 1 })
  await expect(button).toHaveCSS('background-color', 'rgb(14, 110, 110)')
  await expect(button.locator('svg')).toHaveCount(0)
  const box = (await button.boundingBox())!
  expect(box).toEqual({ x: 24, y: height - 24 - 54, width: width - 48, height: 54 })

  const label = page.getByText("Ordering later? I'll remind you in time.", { exact: true })
  await expect(label).toBeInViewport({ ratio: 1 })
  const labelBox = (await label.boundingBox())!
  expect(labelBox.y + labelBox.height).toBeLessThan(box.y)
})

test('the whole list can be scrolled clear of the button', async ({ page }) => {
  await page.locator('.opening-screen').evaluate((screen) => screen.scrollTo(0, screen.scrollHeight))
  const lastRow = (await page.getByRole('listitem').last().boundingBox())!
  const action = (await page.locator('.opening-screen .action').boundingBox())!
  // 24px is the height of the fade above the button.
  expect(lastRow.y + lastRow.height).toBeLessThan(action.y - 24 + 0.5)
  await expect(openButton(page)).toBeInViewport({ ratio: 1 })
})

test('the button opens the plan and the back arrow returns', async ({ page }) => {
  await page.getByRole('radio', { name: 'Saturday' }).tap()
  await openButton(page).tap()
  await expect(planHeading(page)).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.plan-screen').getByText('Sample prices')).toBeInViewport({ ratio: 1 })
  await expect(feeHeading(page)).toBeHidden()
  await expect(openButton(page)).toBeHidden()

  await back(page).tap()
  await expect(feeHeading(page)).toBeInViewport({ ratio: 1 })
  await expect(planHeading(page)).toBeHidden()
  await expect(page.getByRole('radio', { name: 'Saturday' })).toBeChecked()
})

test('slides forward to the plan and the other way back', async ({ page }) => {
  const width = page.viewportSize()!.width

  const forward = await recordMove(page, '.main-button')
  expect(forward[0]).toMatchObject({ opening: 0, plan: width })
  expect(forward.at(-1)).toMatchObject({ opening: -width, plan: 0 })

  const backward = await recordMove(page, '.back')
  expect(backward[0]).toMatchObject({ opening: -width, plan: 0 })
  expect(backward.at(-1)).toMatchObject({ opening: 0, plan: width })

  for (const [frames, direction] of [[forward, -1], [backward, 1]] as const) {
    const moving = frames.filter(({ plan }) => plan > 0.5 && plan < width - 0.5)
    expect(moving.length).toBeGreaterThan(2)
    for (const { opening, plan, bothVisible } of moving) {
      expect(plan - opening).toBeCloseTo(width, 0)
      expect(bothVisible).toBe(true)
    }
    for (const [index, { plan }] of frames.entries()) {
      if (index > 0) expect((plan - frames[index - 1].plan) * direction).toBeGreaterThanOrEqual(0)
    }
  }
})

test('going back halfway carries on from where the screens are', async ({ page }) => {
  const { before, after } = await page.evaluate(async () => {
    const plan = document.querySelector('.plan-screen')!
    const left = () => plan.getBoundingClientRect().left
    document.querySelector<HTMLElement>('.main-button')!.click()
    for (const slide of plan.getAnimations()) {
      slide.pause()
      slide.currentTime = 60
    }
    const before = left()
    document.querySelector<HTMLElement>('.back')!.click()
    return { before, after: left() }
  })
  expect(before).toBeGreaterThan(0)
  expect(before).toBeLessThan(page.viewportSize()!.width)
  expect(after).toBeCloseTo(before, 0)
  await expect(planHeading(page)).toBeHidden()
  await expect(feeHeading(page)).toBeInViewport({ ratio: 1 })
})

test('fades instead of sliding when the phone asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  for (const button of ['.main-button', '.back']) {
    const frames = await recordMove(page, button)
    expect(frames.every(({ opening, plan }) => opening === 0 && plan === 0)).toBe(true)
    expect(frames.filter(({ opacity }) => opacity > 0 && opacity < 1).length).toBeGreaterThan(2)
  }
  await expect(feeHeading(page)).toBeVisible()
  await expect(planHeading(page)).toBeHidden()
})

test('works by keyboard, with focus following the move', async ({ page }) => {
  await openButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(planHeading(page)).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(back(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(openButton(page)).toBeFocused()
})

test('the plan heading fits on one line and the back arrow is easy to tap', async ({ page }) => {
  await openButton(page).tap()
  await expect(planHeading(page)).toBeInViewport({ ratio: 1 })
  // The heading is fully in view a moment before the slide ends.
  await page.locator('.plan-screen').evaluate((screen) => Promise.all(screen.getAnimations().map((slide) => slide.finished)))
  const text = await planHeading(page).evaluate((heading) => {
    const range = document.createRange()
    range.selectNodeContents(heading)
    return { right: range.getBoundingClientRect().right, lines: range.getClientRects().length }
  })
  expect(text.lines).toBe(1)
  expect(text.right).toBeLessThanOrEqual(page.viewportSize()!.width - 24)

  const box = (await back(page).boundingBox())!
  expect(Math.round(box.width)).toBeGreaterThanOrEqual(44)
  expect(Math.round(box.height)).toBeGreaterThanOrEqual(44)
})
