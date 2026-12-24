import { expect, test, type Page } from '@playwright/test'

const teal = 'rgb(14, 110, 110)'
const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const day = (page: Page, name: string) => page.getByRole('radio', { name })
const row = (page: Page, time: string) =>
  page.getByRole('listitem').filter({ has: page.getByText(time, { exact: true }) })

/** Starts recording where an element is, on every frame, until its movement stops. */
const recordLefts = (page: Page, selector: string) =>
  page.locator(selector).evaluate((element) => {
    const lefts: number[] = []
    const record = () => {
      lefts.push(element.getBoundingClientRect().left)
      if (lefts.length < 60) requestAnimationFrame(record)
    }
    record()
    Object.assign(window, { lefts })
  })
const recordedLefts = async (page: Page) => {
  await page.waitForFunction(() => (window as unknown as { lefts: number[] }).lefts.length >= 60)
  return page.evaluate(() => (window as unknown as { lefts: number[] }).lefts)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('shows Monday to Sunday with today, Thursday, selected in teal', async ({ page }) => {
  const options = page.getByRole('radio')
  await expect(options).toHaveCount(7)
  for (const [index, name] of names.entries()) {
    await expect(options.nth(index)).toHaveAccessibleName(name)
    await expect(options.nth(index)).toBeChecked({ checked: name === 'Thursday' })
  }

  const marker = page.locator('.day-marker')
  await expect(marker).toHaveCSS('background-color', teal)
  const box = (await marker.boundingBox())!
  const thursday = (await page.getByText('Thu', { exact: true }).boundingBox())!
  expect(box.x).toBeCloseTo(thursday.x - 10, 0)
  expect(box.x + box.width).toBeCloseTo(thursday.x + thursday.width + 10, 0)
})

test('tapping a day shows its hours and leaves the fee right now alone', async ({ page }) => {
  const now = page.getByRole('heading', { level: 1 })
  const before = await now.textContent()

  await day(page, 'Saturday').tap()
  await expect(day(page, 'Saturday')).toBeChecked()
  await expect(row(page, '7pm')).toHaveText('7pm$15 to $23')
  await expect(row(page, '4pm')).toHaveText('4pm$4 to $6')
  await expect(now).toHaveText(before!)
  await expect(page.getByText('Good time to order. Climbs around 6pm.')).toBeVisible()

  await day(page, 'Thursday').tap()
  await expect(row(page, '7pm')).toHaveText('7pm$11 to $17')
})

test('bars and the day marker glide to their new place', async ({ page }) => {
  for (const selector of ['.hour:nth-child(4) .hour-bar', '.day-marker']) {
    await day(page, 'Thursday').tap()
    await page.waitForTimeout(400)
    await recordLefts(page, selector)
    await day(page, 'Saturday').tap()
    const lefts = await recordedLefts(page)
    const [start, end] = [lefts[0], lefts.at(-1)!]
    expect(end).toBeGreaterThan(start)
    expect(lefts.filter((left) => left > start + 0.5 && left < end - 0.5).length).toBeGreaterThan(2)
  }
})

test('nothing slides when the phone asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await recordLefts(page, '.hour:nth-child(4) .hour-bar')
  await day(page, 'Saturday').tap()
  expect(new Set(await recordedLefts(page)).size).toBe(2)
  await expect(row(page, '7pm')).toHaveText('7pm$15 to $23')
})

test('arrow keys move between days', async ({ page }) => {
  await day(page, 'Thursday').focus()
  await page.keyboard.press('ArrowRight')
  await expect(day(page, 'Friday')).toBeChecked()
  await expect(row(page, '7pm')).toHaveText('7pm$14 to $20')
})

test('day names line up with the screen edges and are easy to tap', async ({ page }) => {
  const width = page.viewportSize()!.width
  const monday = (await page.getByText('Mon', { exact: true }).boundingBox())!
  const sunday = (await page.getByText('Sun', { exact: true }).boundingBox())!
  expect(monday.x).toBeCloseTo(24, 0)
  expect(sunday.x + sunday.width).toBeCloseTo(width - 24, 0)

  for (const name of names) {
    expect((await day(page, name).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await day(page, name).tap()
    await expect(day(page, name)).toBeChecked()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})
