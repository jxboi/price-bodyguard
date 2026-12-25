import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { areas, sampleFees, type Area } from '../src/areas'
import { days } from '../src/fees'

const opening = (page: Page) => page.locator('.opening-screen')
const screen = (page: Page) => page.locator('.area-screen')
const area = (page: Page) => page.locator('.area')
const heading = (page: Page) => page.getByRole('heading', { name: 'Where are you eating?' })
const option = (page: Page, name: Area) => screen(page).getByRole('button', { name })
const bigFee = (page: Page) => page.locator('.fee-now-range')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('price-bodyguard')!))

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function choose(page: Page, name: Area) {
  await area(page).tap()
  await settle(page)
  await option(page, name).tap()
  await settle(page)
}

async function setPlan(page: Page) {
  await opening(page).locator('.main-button').tap()
  await settle(page)
  await page.locator('.plan-screen .main-button').tap()
  await settle(page)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('the numbers are the ones in the docs, and every area differs', ({ viewport }) => {
  test.skip(viewport?.width !== 390, 'It has no screen, so one run is enough.')
  const rows = (text: string) =>
    days.map((day) => text.match(new RegExp(`^\\| ${day} \\|(.*)\\|$`, 'm'))![1].split('|').map(Number))
  const others = readFileSync('docs/areas.md', 'utf8').split('\n### ').slice(1)
  const docs = new Map(others.map((text) => [text.split('\n')[0], rows(text)]))
  docs.set('Tampines', rows(readFileSync('docs/first-slice.md', 'utf8')))
  expect([...docs.keys()].sort()).toEqual([...areas])
  for (const name of areas) expect(days.map((day) => sampleFees[name][day]), name).toEqual(docs.get(name))
  expect(new Set(areas.map((name) => JSON.stringify(sampleFees[name]))).size).toBe(areas.length)
  // The charts are drawn for fees up to this.
  expect(Math.max(...areas.flatMap((name) => Object.values(sampleFees[name]).flat()))).toBe(19)
})

test('it slides forward to every area with its fee right now, and going back changes nothing', async ({ page }) => {
  const slide = () =>
    page.evaluate(async () => {
      const places: number[] = []
      for (let frame = 0; frame < 30; frame++) {
        places.push(document.querySelector('.area-screen')!.getBoundingClientRect().x)
        await new Promise(requestAnimationFrame)
      }
      return places
    })
  await area(page).tap()
  const places = await slide()
  expect(places.filter((x) => x > 1).length).toBeGreaterThan(2)
  expect(places.at(-1)).toBeCloseTo(0, 0)
  await expect(heading(page)).toBeFocused()
  await expect(screen(page).getByText('Sample prices')).toBeInViewport({ ratio: 1 })
  expect(await screen(page).locator('.area-option').allInnerTexts()).toEqual([
    expect.stringMatching(/^Bedok\s+\$2 to \$4$/),
    expect.stringMatching(/^Jurong East\s+\$3 to \$5$/),
    expect.stringMatching(/^Orchard\s+\$4 to \$6$/),
    expect.stringMatching(/^Punggol\s+\$2 to \$4$/),
    expect.stringMatching(/^Tampines\s+\$3 to \$5$/),
  ])
  await expect(screen(page).locator('[aria-current=true]')).toHaveText(/^Tampines/)

  await screen(page).getByRole('button', { name: 'Back' }).tap()
  expect((await slide()).at(-1)).toBeGreaterThan(300)
  await expect(area(page)).toHaveText('Tampines')
  await expect(area(page)).toBeFocused()
  await expect(bigFee(page)).toHaveText('$3 to $5')
})

test('choosing an area changes every usual fee', async ({ page }) => {
  await choose(page, 'Punggol')
  await expect(area(page)).toHaveText('Punggol')
  await expect(area(page)).toBeFocused()
  await expect(bigFee(page)).toHaveText('$2 to $4')
  await expect(opening(page).locator('.advice')).toHaveText('Good time to order. Climbs around 7pm.')
  await expect(opening(page).locator('.hour-range')).toHaveText([
    '$2 to $4', '$3 to $5', '$4 to $6', '$9 to $13', '$8 to $12', '$5 to $7', '$3 to $5',
  ])
  await page.locator('.add-fee').tap()
  await expect(page.locator('.usual-fee')).toHaveText('Usual fee right now, $2 to $4')
  await page.locator('.fee-screen').getByRole('button', { name: 'Back' }).tap()
  await settle(page)

  await choose(page, 'Orchard')
  await expect(opening(page).locator('.advice')).toHaveText('Good time to order. Climbs around 6pm.')
  await opening(page).locator('.main-button').tap()
  await settle(page)
  const plan = page.locator('.plan-screen')
  await expect(plan.locator('.plan-fee-range')).toHaveText('$14 to $20')
  await expect(plan.locator('.promise')).toHaveText("I'll nudge you at 5pm, while it's $6 to $8.")
  await plan.locator('.main-button').tap()
  await settle(page)
  await skip(page, 'to 5pm')
  await expect(page.locator('.nudge-message')).toContainText("Order before 6 and you'll save around $10.")
})

test('a plan and its reminder keep the area they were set for', async ({ page }) => {
  await setPlan(page)
  await choose(page, 'Bedok')
  await page.locator('.see-plans').tap()
  await settle(page)
  await expect(page.locator('.plan-range')).toHaveText('$11 to $17')
  await page.locator('.change-plan').tap()
  await settle(page)
  const change = page.locator('.change-screen')
  await expect(change.locator('.plan-fee-range')).toHaveText('$11 to $17')
  await change.getByRole('radio', { name: '6pm' }).tap()
  await change.locator('.main-button').tap()
  await settle(page)
  await expect(page.locator('.plan-range')).toHaveText('$9 to $13')

  await skip(page, 'to 5pm')
  await expect(page.locator('.nudge-message')).toContainText('save around $6.')
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await skip(page, '15 min')
  await expect(page.locator('.nudge-message')).toContainText('save around $6.')
})

test('the area survives a reload, and Start over goes back to Tampines', async ({ page }) => {
  await choose(page, 'Jurong East')
  await setPlan(page)
  await page.reload()
  await expect(area(page)).toHaveText('Jurong East')
  await expect(opening(page).locator('.action-label')).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
  expect((await stored(page)).plans).toEqual([{ area: 'Jurong East', day: 'Thu', hour: 19, nudgeAt: 5340 }])
  await page.getByRole('button', { name: 'Start over' }).tap()
  await expect(area(page)).toHaveText('Tampines')
})

test('plans and a reminder saved before there were areas are still there, for Tampines', async ({ page }) => {
  const plan = '{"day":"Thu","hour":19,"nudgeAt":5340}'
  const friday = '{"day":"Fri","hour":19,"nudgeAt":6780}'
  const kept = `{"time":5345,"plans":[${friday}],"reminder":{"plan":${plan},"at":5355},"seen":[]}`
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', kept), kept)
  await page.reload()
  await expect(area(page)).toHaveText('Tampines')
  await choose(page, 'Bedok')
  await page.locator('.see-plans').tap()
  await expect(page.locator('.plan-range')).toHaveText(['$11 to $17', '$14 to $20'])
  await skip(page, '15 min')
  await expect(page.locator('.nudge-message')).toContainText('save around $9.')
})

test('a nudge that comes meanwhile gives the list back', async ({ page }) => {
  await setPlan(page)
  await area(page).tap()
  await settle(page)
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(heading(page)).toBeFocused({ timeout: 6000 })
  await expect(option(page, 'Tampines')).toContainText('$4 to $6')
})

test('everything is on one line, fits and is easy to tap', async ({ page }) => {
  const edge = page.viewportSize()!.width - 24
  await choose(page, 'Jurong East')
  const word = (await area(page).boundingBox())!
  expect(word.height).toBeGreaterThanOrEqual(44)
  const chip = (await opening(page).locator('.chip').boundingBox())!
  expect(word.x + word.width).toBeLessThan(chip.x - 12)

  // Saturday 7pm, with the longest ranges.
  await page.evaluate(() => localStorage.setItem('price-bodyguard', '{"time":8340,"plans":[]}'))
  await page.reload()
  await area(page).tap()
  await settle(page)
  expect(await screen(page).evaluate((it) => [it.scrollHeight <= it.clientHeight, it.scrollWidth <= it.clientWidth])).toEqual([true, true])
  for (const name of areas) {
    const row = (await option(page, name).boundingBox())!
    expect(row.height).toBeGreaterThanOrEqual(44)
    const range = (await option(page, name).locator('.area-range').boundingBox())!
    expect(range.x + range.width).toBeCloseTo(edge, 0)
    expect(range.height).toBeLessThan(30)
  }
})

test('it works by keyboard', async ({ page }) => {
  const press = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key)
    await settle(page)
  }
  await press('Tab')
  await expect(area(page)).toBeFocused()
  expect(await area(page).evaluate((it) => getComputedStyle(it, '::after').outlineStyle)).toBe('solid')
  await press('Enter', 'Tab')
  await expect(option(page, 'Bedok')).toBeFocused()
  await expect(option(page, 'Bedok')).toHaveCSS('outline-style', 'solid')
  await press('Enter')
  await expect(area(page)).toHaveText('Bedok')
  await expect(area(page)).toBeFocused()
})

test('with less motion it only fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.evaluate(() => {
    const animated = new Set<string>()
    document.addEventListener('transitionrun', (event) => animated.add(event.propertyName))
    Object.assign(window, { animated })
  })
  await choose(page, 'Orchard')
  const animated = await page.evaluate(() => [...(window as unknown as { animated: Set<string> }).animated])
  expect(animated).toContain('opacity')
  expect(animated.filter((property) => !['opacity', 'visibility', 'color', 'background-color'].includes(property))).toEqual([])
})

/** Does something and follows the list of areas on every frame, from its left edge, to well past the change. */
async function followList(page: Page, act: () => void) {
  return page.evaluate(async (act) => {
    const frames: { checks: number[]; names: number[][]; thin: number[]; bold: number[]; right: number[] }[] = []
    new Function(`(${act})()`)()
    const start = performance.now()
    while (performance.now() - start < 700) {
      await new Promise(requestAnimationFrame)
      const list = document.querySelector('.areas')!.getBoundingClientRect()
      const each = <T>(selector: string, read: (element: Element) => T) =>
        [...document.querySelectorAll(`.areas ${selector}`)].map(read)
      // The text itself, because its element can be wider.
      const text = (element: Element) => {
        const range = document.createRange()
        range.selectNodeContents(element)
        return range.getBoundingClientRect()
      }
      frames.push({
        checks: each('.check-icon', (icon) => icon.getBoundingClientRect().left - list.left),
        names: each('.area-name > span', (name) => [text(name).left - list.left, text(name).right - list.left]),
        thin: each('.area-name > span', (name) => Number(getComputedStyle(name).opacity)),
        bold: each('.area-name', (name) => Number(getComputedStyle(name, '::after').opacity)),
        right: each('.area-range .cross-fade > *', (fee) => list.right - text(fee).right),
      })
    }
    return frames
  }, String(act))
}

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the bold fades from one area to the other and nothing moves, with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await area(page).tap()
    await settle(page)
    const frames = await followList(page, () => document.querySelectorAll<HTMLElement>('.area-option')[1].click())
    const end = frames.at(-1)!
    // Jurong East is the second in the list and Tampines the last.
    expect(end.bold).toEqual([0, 1, 0, 0, 0])
    expect(end.thin).toEqual([1, 0, 1, 1, 1])
    for (const row of [1, 4]) {
      for (const weight of ['thin', 'bold'] as const) {
        const between = frames.filter((frame) => frame[weight][row] > 0.05 && frame[weight][row] < 0.95)
        expect(between.length).toBeGreaterThan(2)
      }
    }
    for (const { checks, names } of frames) {
      checks.forEach((left, row) => expect(left).toBeCloseTo(end.checks[row], 1))
      names.flat().forEach((side, index) => expect(side).toBeCloseTo(end.names.flat()[index], 1))
    }
  })

  test(`fees stay on the right edge as the hour turns, with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await area(page).tap()
    await settle(page)
    // From 4pm to 10pm, so that fees get longer and shorter.
    for (let hour = 0; hour < 6; hour++) {
      const frames = await followList(page, () => document.querySelectorAll<HTMLElement>('.test-clock button')[1].click())
      expect(frames.filter(({ right }) => right.length > 5).length).toBeGreaterThan(2)
      for (const { right } of frames) for (const gap of right) expect(Math.abs(gap)).toBeLessThan(0.5)
    }
  })
}
