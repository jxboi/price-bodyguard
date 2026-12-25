import { expect, test, type Page } from '@playwright/test'

const teal = 'rgb(14, 110, 110)'
const orange = 'rgb(232, 132, 44)'

const times = ['5pm', '6pm', '7pm', '8pm', '9pm', '10pm']

// The usual range at each time, worked out by hand from docs/first-slice.md, and
// the times that are at least $3 dearer than 5pm.
const week = {
  Monday: { ranges: ['$4 to $6', '$7 to $11', '$10 to $14', '$6 to $10', '$4 to $6', '$4 to $6'], early: ['6pm', '7pm', '8pm'] },
  Tuesday: { ranges: ['$4 to $6', '$7 to $11', '$9 to $13', '$6 to $10', '$4 to $6', '$4 to $6'], early: ['6pm', '7pm', '8pm'] },
  Wednesday: { ranges: ['$4 to $6', '$8 to $12', '$10 to $16', '$7 to $11', '$5 to $7', '$4 to $6'], early: ['6pm', '7pm', '8pm'] },
  Thursday: { ranges: ['$4 to $6', '$9 to $13', '$11 to $17', '$8 to $12', '$5 to $7', '$4 to $6'], early: ['6pm', '7pm', '8pm'] },
  Friday: { ranges: ['$5 to $7', '$10 to $16', '$14 to $20', '$11 to $17', '$6 to $10', '$6 to $8'], early: ['6pm', '7pm', '8pm'] },
  Saturday: { ranges: ['$6 to $8', '$12 to $18', '$15 to $23', '$11 to $17', '$6 to $10', '$5 to $7'], early: ['6pm', '7pm', '8pm'] },
  Sunday: { ranges: ['$6 to $8', '$11 to $17', '$13 to $19', '$10 to $14', '$6 to $8', '$5 to $7'], early: ['6pm', '7pm', '8pm'] },
}

const option = (page: Page, name: string) => page.locator('.plan-screen').getByRole('radio', { name, exact: true })
const fee = (page: Page) => page.getByRole('heading', { level: 2 })
const promise = (page: Page) => page.locator('.promise')
const bar = (page: Page, time: string) => page.locator('.hour-option').filter({ hasText: time }).locator('.fee-bar')

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
  await page.getByRole('button', { name: 'Nudge me before it climbs' }).tap()
  await expect(page.getByRole('heading', { name: 'When are you ordering?' })).toBeInViewport({ ratio: 1 })
})

test('starts on Thursday 7pm with its fee and an early nudge', async ({ page }) => {
  await expect(option(page, 'Thursday')).toBeChecked()
  await expect(option(page, '7pm')).toBeChecked()
  await expect(page.getByRole('group', { name: 'Time' }).getByRole('radio')).toHaveCount(6)
  await expect(fee(page)).toHaveText('Usual fee, Thursday 7pm $11 to $17')
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm, while it's $4 to $6.")
})

test('waits for the meal when it is cheap by then', async ({ page }) => {
  await option(page, '10pm').tap()
  await expect(option(page, '10pm')).toBeChecked()
  await expect(fee(page)).toHaveText('Usual fee, Thursday 10pm $4 to $6')
  await expect(promise(page)).toHaveText("Cheap by then. I'll nudge you when it's time.")
})

test('the heading, fee and message match every day and time, on one line each', async ({ page }) => {
  const right = page.viewportSize()!.width - 24
  for (const [day, { ranges, early }] of Object.entries(week)) {
    await option(page, day).tap()
    for (const [index, time] of times.entries()) {
      await option(page, time).tap()
      await expect(fee(page)).toHaveText(`Usual fee, ${day} ${time} ${ranges[index]}`)
      await expect(promise(page)).toHaveText(
        early.includes(time)
          ? `I'll nudge you at 5pm, while it's ${ranges[0]}.`
          : "Cheap by then. I'll nudge you when it's time.",
      )
      const lines = await page
        .locator('.plan-screen :is(.plan-fee-label .cross-fade > :not(.leaving), .plan-fee-range, .promise .cross-fade > :not(.leaving))')
        .evaluateAll((texts) => texts.map((text) => ({ count: text.getClientRects().length, right: text.getBoundingClientRect().right })))
      expect(lines).toHaveLength(3)
      for (const line of lines) {
        expect(line.count).toBe(1)
        expect(line.right).toBeLessThanOrEqual(right)
      }
    }
  }
})

test('changing the day keeps the time, and going back keeps both', async ({ page }) => {
  await option(page, '8pm').tap()
  await option(page, 'Friday').tap()
  await expect(fee(page)).toHaveText('Usual fee, Friday 8pm $11 to $17')

  await page.getByRole('button', { name: 'Back' }).tap()
  // The opening screen has its own day.
  await expect(page.locator('.opening-screen').getByRole('radio', { name: 'Thursday' })).toBeChecked()
  await page.getByRole('button', { name: 'Nudge me before it climbs' }).tap()
  await expect(option(page, 'Friday')).toBeChecked()
  await expect(fee(page)).toHaveText('Usual fee, Friday 8pm $11 to $17')
})

test('bars show each fee in its colour, with the picked one in full', async ({ page }) => {
  const averages = [5, 11, 14, 10, 6, 5]
  const chart = (await page.locator('.fee-column').first().boundingBox())!
  for (const [index, time] of times.entries()) {
    await expect(bar(page, time)).toHaveCSS('background-color', averages[index] >= 10 ? orange : teal)
    await expect(bar(page, time)).toHaveCSS('opacity', time === '7pm' ? '1' : '0.36')
    const box = (await bar(page, time).boundingBox())!
    expect((box.height / chart.height) * 21).toBeCloseTo(averages[index], 0)
    expect(box.y + box.height).toBeCloseTo(chart.y + chart.height, 0)
  }
})

/** Picks Saturday and records how tall the 7pm bar is, on every frame, until it stops. */
const recordHeights = (page: Page) =>
  option(page, 'Saturday').evaluate(async (input: HTMLInputElement) => {
    const bar = document.querySelector('.hour-option:nth-child(3) .fee-bar')!
    const heights = [bar.getBoundingClientRect().height]
    input.click()
    for (let index = 0; index < 40; index++) {
      await new Promise(requestAnimationFrame)
      heights.push(bar.getBoundingClientRect().height)
    }
    return heights
  })

test('bars glide to their new height', async ({ page }) => {
  const heights = await recordHeights(page)
  const [start, end] = [heights[0], heights.at(-1)!]
  expect(end).toBeGreaterThan(start)
  expect(heights.filter((height) => height > start + 0.5 && height < end - 0.5).length).toBeGreaterThan(2)
})

test('bars do not glide when the phone asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(new Set(await recordHeights(page)).size).toBe(2)
})

test('everything fits without scrolling, and times are easy to tap', async ({ page }) => {
  const { height } = page.viewportSize()!
  const button = page.getByRole('button', { name: 'Nudge me', exact: true })
  await expect(button).toBeInViewport({ ratio: 1 })
  const box = (await button.boundingBox())!
  expect(box.y + box.height).toBe(height - 24)
  expect(await page.locator('.plan-screen').evaluate((screen) => screen.scrollHeight - screen.clientHeight)).toBe(0)

  for (const time of times) {
    const target = (await option(page, time).boundingBox())!
    expect(target.width).toBeGreaterThanOrEqual(44)
    expect(target.height).toBeGreaterThanOrEqual(44)
  }
})

test('arrow keys move between times', async ({ page }) => {
  await option(page, '7pm').focus()
  await page.keyboard.press('ArrowRight')
  await expect(option(page, '8pm')).toBeChecked()
  await expect(fee(page)).toHaveText('Usual fee, Thursday 8pm $8 to $12')
})

test('"Nudge me" returns to the opening screen', async ({ page }) => {
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(page.getByRole('heading', { name: 'Usual delivery fee right now' })).toBeInViewport({ ratio: 1 })
})
