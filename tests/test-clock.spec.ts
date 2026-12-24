import { expect, test, type Page } from '@playwright/test'

const control = (page: Page) => page.getByRole('complementary', { name: 'Test control' })
const clock = (page: Page) => control(page).getByRole('status')
const skip = (page: Page, to: string) => control(page).getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const feeNow = (page: Page) => page.locator('.fee-now-range')
const advice = (page: Page) => page.locator('.advice')

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('is labelled as a test control and sits outside the phone', async ({ page }) => {
  await expect(control(page).getByText('Test control', { exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByText('Test control')).toHaveCount(0)

  const { width, height } = page.viewportSize()!
  for (const size of [{ width, height }, { width: 700, height: 900 }, { width: 1280, height: 720 }]) {
    await page.setViewportSize(size)
    const phone = (await page.getByRole('main').boundingBox())!
    const box = (await control(page).boundingBox())!
    const isBelow = box.y >= phone.y + phone.height
    const isBeside = box.x >= phone.x + phone.width
    expect(isBelow || isBeside).toBe(true)
    expect(box.x + box.width).toBeLessThanOrEqual(size.width)
  }
})

test('skipping from 4pm to 5pm changes the fee right now', async ({ page }) => {
  await expect(clock(page)).toHaveText('Thursday 4pm')
  await expect(feeNow(page)).toHaveText('$3 to $5')
  await skip(page, 'to 5pm')
  await expect(clock(page)).toHaveText('Thursday 5pm')
  await expect(feeNow(page)).toHaveText('$4 to $6')
  await expect(advice(page)).toHaveText('Good time to order. Climbs around 6pm.')
})

test('the fee fades to its new value', async ({ page }) => {
  const opacities = await page.evaluate(async () => {
    const buttons = document.querySelectorAll<HTMLElement>('.test-clock button')
    buttons[1].click()
    const seen: number[] = []
    for (let index = 0; index < 30; index++) {
      const leaving = document.querySelector('.fee-now-range .leaving')
      if (leaving) seen.push(Number(getComputedStyle(leaving).opacity))
      await new Promise(requestAnimationFrame)
    }
    return seen
  })
  expect(opacities.filter((opacity) => opacity > 0 && opacity < 1).length).toBeGreaterThan(2)
})

test('skips 15 minutes, then on to the next full hour', async ({ page }) => {
  await skip(page, 'to 5pm')
  await skip(page, '15 min')
  await expect(clock(page)).toHaveText('Thursday 5:15pm')
  await expect(feeNow(page)).toHaveText('$4 to $6')
  await skip(page, 'to 6pm')
  await expect(clock(page)).toHaveText('Thursday 6pm')
  for (let quarter = 0; quarter < 4; quarter++) await skip(page, '15 min')
  await expect(clock(page)).toHaveText('Thursday 7pm')
})

test('the advice stays true all evening, on one line', async ({ page }) => {
  const evening = [
    ['5pm', '$4 to $6', 'Good time to order. Climbs around 6pm.'],
    ['6pm', '$9 to $13', 'Worth waiting. Drops around 9pm.'],
    ['7pm', '$11 to $17', 'Worth waiting. Drops around 9pm.'],
    ['8pm', '$8 to $12', 'Worth waiting. Drops around 9pm.'],
    ['9pm', '$5 to $7', 'Good time to order.'],
    ['10pm', '$4 to $6', 'Good time to order.'],
  ]
  for (const [time, fee, words] of evening) {
    await skip(page, `to ${time}`)
    await expect(feeNow(page)).toHaveText(fee)
    await expect(advice(page)).toHaveText(words)
    const text = await advice(page).evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element.querySelector('.cross-fade > span')!)
      return { right: range.getBoundingClientRect().right, lines: range.getClientRects().length }
    })
    expect(text.lines).toBe(1)
    expect(text.right).toBeLessThanOrEqual(page.viewportSize()!.width - 24)
  }
})

test('goes from the end of the evening to 4pm the next day, and today follows', async ({ page }) => {
  for (const time of ['5pm', '6pm', '7pm', '8pm', '9pm', '10pm']) await skip(page, `to ${time}`)
  await skip(page, '15 min')
  await expect(clock(page)).toHaveText('Thursday 10:15pm')
  await skip(page, 'to Fri 4pm')
  await expect(clock(page)).toHaveText('Friday 4pm')
  await expect(feeNow(page)).toHaveText('$3 to $5')
  await expect(page.getByRole('radio', { name: 'Friday' })).toBeChecked()

  await page.getByRole('button', { name: 'Nudge me before it climbs' }).tap()
  await expect(page.getByRole('heading', { name: 'Friday 7pm' })).toBeVisible()
})

test('leaves the days the user picked alone', async ({ page }) => {
  await page.getByRole('radio', { name: 'Saturday' }).tap()
  await skip(page, 'to 5pm')
  await expect(page.getByRole('radio', { name: 'Saturday' })).toBeChecked()
  await expect(feeNow(page)).toHaveText('$4 to $6')
})

test('changing screens after using the control shows the new screen from its top', async ({ page }) => {
  const scrollToControl = () => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await scrollToControl()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Nudge me before it climbs' }).tap()
  await expect(page.getByRole('button', { name: 'Back' })).toBeInViewport({ ratio: 1 })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)

  await scrollToControl()
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(page.getByText('Tampines', { exact: true })).toBeInViewport({ ratio: 1 })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})
