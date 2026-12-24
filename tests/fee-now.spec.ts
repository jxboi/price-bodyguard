import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('leads with the usual fee right now as the largest text', async ({ page }) => {
  const fee = page.getByRole('heading', { level: 1 }).getByText('$3 to $5', { exact: true })
  await expect(fee).toBeInViewport({ ratio: 1 })

  const largest = await page.evaluate(() => {
    const withText = [...document.querySelectorAll('.opening-screen *')].filter((element) =>
      [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()),
    )
    const size = (element: Element) => parseFloat(getComputedStyle(element).fontSize)
    const max = Math.max(...withText.map(size))
    return withText.filter((element) => size(element) === max).map((element) => element.textContent)
  })
  expect(largest).toEqual(['$3 to $5'])
})

test('says when it climbs, below the fee and on one line', async ({ page }) => {
  const heading = await page.getByRole('heading', { level: 1 }).boundingBox()
  const advice = page.getByText('Good time to order. Climbs around 6pm.', { exact: true })
  await expect(advice).toBeVisible()

  // Measures the words themselves, not the box around them.
  const text = await advice.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    const { top, right } = range.getBoundingClientRect()
    return { top, right, lines: range.getClientRects().length }
  })
  expect(text.lines).toBe(1)
  expect(text.right).toBeLessThanOrEqual(page.viewportSize()!.width - 24)
  expect(text.top).toBeGreaterThanOrEqual(heading!.y + heading!.height)
})

test('has the area with a pin and the sample prices chip at the top', async ({ page }) => {
  const top = page.locator('.opening-screen header')
  const area = top.getByRole('button', { name: 'Tampines. Change area' })
  await expect(area).toBeInViewport({ ratio: 1 })
  await expect(area.locator('.pin')).toBeVisible()
  await expect(top.getByText('Sample prices', { exact: true })).toBeInViewport({ ratio: 1 })

  const bar = await top.boundingBox()
  const heading = await page.getByRole('heading', { level: 1 }).boundingBox()
  expect(bar!.y + bar!.height).toBeLessThanOrEqual(heading!.y)
})
