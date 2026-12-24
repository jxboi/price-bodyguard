import { expect, test } from '@playwright/test'

const teal = 'rgb(14, 110, 110)'
const orange = 'rgb(232, 132, 44)'

// Thursday, from the sample data in docs/first-slice.md.
const thursday = [
  { time: '4pm', range: '$3 to $5', bar: teal },
  { time: '5pm', range: '$4 to $6', bar: teal },
  { time: '6pm', range: '$9 to $13', bar: orange },
  { time: '7pm', range: '$11 to $17', bar: orange },
  { time: '8pm', range: '$8 to $12', bar: orange },
  { time: '9pm', range: '$5 to $7', bar: teal },
  { time: '10pm', range: '$4 to $6', bar: teal },
]

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('lists 4pm to 10pm with a time, a coloured bar and a range', async ({ page }) => {
  const rows = page.getByRole('listitem')
  await expect(rows).toHaveCount(7)

  for (const [index, { time, range, bar }] of thursday.entries()) {
    const row = rows.nth(index)
    await expect(row.getByText(time, { exact: true })).toBeVisible()
    await expect(row.getByText(range, { exact: true })).toBeVisible()
    await expect(row.locator('.hour-bar')).toBeVisible()
    await expect(row.locator('.hour-bar')).toHaveCSS('background-color', bar)
  }
})

test('shows only the cheapest time, 4pm, in teal', async ({ page }) => {
  const times = page.getByRole('listitem').getByText(/^\d+pm$/)
  await expect(times).toHaveCount(7)
  const inTeal = await times.evaluateAll(
    (elements, colour) => elements.filter((e) => getComputedStyle(e).color === colour).map((e) => e.textContent),
    teal,
  )
  expect(inTeal).toEqual(['4pm'])
})

test('places each bar on one shared dollar scale', async ({ page }) => {
  const ends = await page.locator('.hour-bar').evaluateAll((bars) =>
    bars.map((bar) => {
      const track = bar.parentElement!.getBoundingClientRect()
      const { left, right } = bar.getBoundingClientRect()
      return [left, right].map((x) => ((x - track.left) / track.width) * 24)
    }),
  )
  for (const [index, { range }] of thursday.entries()) {
    const [low, high] = range.match(/\d+/g)!.map(Number)
    expect(ends[index][0]).toBeCloseTo(low, 0)
    expect(ends[index][1]).toBeCloseTo(high, 0)
  }
})

test('keeps times and ranges on the screen edges, clear of the bars', async ({ page }) => {
  const rows = await page.getByRole('listitem').evaluateAll((items) =>
    items.map((item) => {
      const text = (element: Element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        return range.getBoundingClientRect()
      }
      const [time, track, fee] = [...item.children]
      return {
        timeLeft: text(time).left,
        timeRight: text(time).right,
        trackLeft: track.getBoundingClientRect().left,
        trackRight: track.getBoundingClientRect().right,
        feeLeft: text(fee).left,
        feeRight: text(fee).right,
      }
    }),
  )
  for (const row of rows) {
    expect(row.timeLeft).toBeCloseTo(24, 0)
    expect(row.feeRight).toBeCloseTo(page.viewportSize()!.width - 24, 0)
    expect(row.timeRight).toBeLessThan(row.trackLeft)
    expect(row.trackRight).toBeLessThan(row.feeLeft)
  }
})
