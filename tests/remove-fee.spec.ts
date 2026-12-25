import { expect, test, type Page } from '@playwright/test'

const line = (page: Page) => page.locator('.add-fee')
const heading = (page: Page) => page.getByRole('heading', { name: 'What fee do you see?' })
const remove = (page: Page) => page.locator('.remove-fee')
const save = (page: Page) => page.getByRole('button', { name: 'Save fee' })
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('price-bodyguard')!))

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function open(page: Page) {
  await line(page).tap()
  await settle(page)
}

async function saveFee(page: Page, fee: number) {
  await open(page)
  await page.getByRole('slider', { name: 'Fee you see' }).fill(String(fee))
  await save(page).tap()
  await settle(page)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a fee added this hour is removed in one tap, after a reload too', async ({ page }) => {
  await saveFee(page, 22)
  await open(page)
  await expect(remove(page)).toHaveText('Remove fee')
  await remove(page).tap()
  await expect(line(page)).toHaveText('Seeing a different fee?')
  await expect(line(page)).toBeFocused()
  expect((await stored(page)).seen).toEqual([])

  await page.reload()
  await expect(line(page)).toHaveText('Seeing a different fee?')
  await open(page)
  await expect(page.locator('.fee-seen-number')).toHaveText('$4')
  await expect(remove(page)).toBeHidden()
})

test('only the fee from this hour goes, whatever the slider says', async ({ page }) => {
  await saveFee(page, 22)
  await skip(page, 'to 5pm')
  await saveFee(page, 9)
  await open(page)
  await page.getByRole('button', { name: '$1 more' }).tap()
  await remove(page).tap()
  await expect(line(page)).toHaveText('Seeing a different fee?')
  expect((await stored(page)).seen).toEqual([{ area: 'Tampines', at: 5280, fee: 22 }])
})

test('it is only offered while there is a fee from this hour', async ({ page }) => {
  await open(page)
  await expect(remove(page)).toBeHidden()
  // Nor does it show up while the screen leaves after the first save.
  await save(page).tap()
  await expect(remove(page)).toBeHidden()
  await settle(page)

  await open(page)
  await expect(remove(page)).toBeVisible()
  const before = await save(page).boundingBox()
  await skip(page, 'to 5pm')
  await expect(remove(page)).toBeHidden()
  await expect(heading(page)).toBeVisible()
  expect((await save(page).boundingBox())!.width).toBe(before!.width)
})

test('it works by keyboard, is easy to tap and fits', async ({ page }) => {
  await saveFee(page, 22)
  await page.keyboard.press('Enter')
  await settle(page)
  const box = (await remove(page).boundingBox())!
  const kept = (await page.locator('.kept-here').boundingBox())!
  expect(box.height).toBeGreaterThanOrEqual(44)
  expect(box.x).toBe(24)
  expect(box.y + box.height).toBeLessThanOrEqual(kept.y)
  const fits = await page.locator('.fee-screen').evaluate((it) => it.scrollHeight <= it.clientHeight)
  expect(fits).toBe(true)

  for (let presses = 0; presses < 4; presses++) await page.keyboard.press('Tab')
  await expect(remove(page)).toBeFocused()
  await expect(remove(page).locator('span')).toHaveCSS('outline-style', 'solid')
  await page.keyboard.press('Enter')
  await expect(line(page)).toHaveText('Seeing a different fee?')
  await expect(line(page)).toBeFocused()
})
