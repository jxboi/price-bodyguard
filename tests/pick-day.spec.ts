import { expect, test, type Page } from '@playwright/test'

const teal = 'rgb(14, 110, 110)'
const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// The plan screen has a day picker too.
const opening = (page: Page) => page.locator('.opening-screen')
const day = (page: Page, name: string) => opening(page).getByRole('radio', { name })
const row = (page: Page, time: string) =>
  page.getByRole('listitem').filter({ has: page.getByText(time, { exact: true }) })

/** Starts recording where an element is, on every frame, until its movement stops. */
const recordLefts = (page: Page, selector: string) =>
  opening(page).locator(selector).evaluate((element) => {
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

  const marker = opening(page).locator('.day-marker')
  await expect(marker).toHaveCSS('background-color', teal)
  const box = (await marker.boundingBox())!
  const thursday = (await opening(page).getByText('Thu', { exact: true }).boundingBox())!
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
  const monday = (await opening(page).getByText('Mon', { exact: true }).boundingBox())!
  const sunday = (await opening(page).getByText('Sun', { exact: true }).boundingBox())!
  expect(monday.x).toBeCloseTo(24, 0)
  expect(sunday.x + sunday.width).toBeCloseTo(width - 24, 0)

  for (const name of names) {
    expect((await day(page, name).boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await day(page, name).tap()
    await expect(day(page, name)).toBeChecked()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
})

/** The darkest and lightest pixel (0 to 255) in the part of a name on, and the part off, the marker. */
const nameShades = async (page: Page) => {
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64')
  return page.evaluate(async (picture) => {
    const image = new Image()
    image.src = `data:image/png;base64,${picture}`
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    canvas.drawImage(image, 0, 0)

    const marker = document.querySelector('.day-marker')!.getBoundingClientRect()
    const shades: { name: string; on: boolean; darkest: number; lightest: number }[] = []
    for (const element of document.querySelectorAll('.opening-screen label.day > span')) {
      const box = element.getBoundingClientRect()
      const parts = [
        { on: false, from: box.left, to: Math.min(box.right, marker.left) },
        { on: true, from: Math.max(box.left, marker.left), to: Math.min(box.right, marker.right) },
        { on: false, from: Math.max(box.left, marker.right), to: box.right },
      ]
      for (const { on, from, to } of parts) {
        const left = Math.ceil(from) + 1
        const width = Math.floor(to) - 1 - left
        // A thinner slice can fall between two letters.
        if (width < 8) continue
        const { data } = canvas.getImageData(left, Math.round(box.top), width, Math.round(box.height))
        const greens = data.filter((_, index) => index % 4 === 1)
        shades.push({ name: element.textContent!, on, darkest: Math.min(...greens), lightest: Math.max(...greens) })
      }
    }
    return shades
  }, picture)
}

const expectReadable = (shades: Awaited<ReturnType<typeof nameShades>>) => {
  for (const { name, on, darkest, lightest } of shades) {
    // Off the marker: grey letters on off-white. On it: light letters on teal.
    expect(darkest, `${name} ${on ? 'on' : 'off'} the marker`).toBeLessThan(150)
    expect(lightest, `${name} ${on ? 'on' : 'off'} the marker`).toBeGreaterThan(200)
  }
}

test('every day name stays readable while the marker passes', async ({ page }) => {
  await day(page, 'Monday').tap()
  await page.waitForTimeout(400)
  await day(page, 'Saturday').evaluate((input: HTMLInputElement) => {
    input.click()
    return Promise.resolve().then(() => {
      for (const glide of document.querySelector('.day-marker-layer')!.getAnimations()) glide.pause()
    })
  })

  const places = new Set<number>()
  for (const time of [0, 30, 60, 90, 120, 160, 200, 249]) {
    const left = await opening(page).locator('.day-marker-layer').evaluate((layer, time) => {
      for (const glide of layer.getAnimations()) glide.currentTime = time
      return layer.querySelector('.day-marker')!.getBoundingClientRect().left
    }, time)
    places.add(left)
    expectReadable(await nameShades(page))
  }
  expect(places.size).toBe(8)
})

test('with less motion, the marker and the name colours change together', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await day(page, 'Saturday').evaluate((input: HTMLInputElement) => input.click())
  expect(await opening(page).locator('.day-picker').evaluate((row) => row.getAnimations({ subtree: true }).length)).toBe(0)
  expectReadable(await nameShades(page))
})

test('prices carry on from what is on screen when days are tapped quickly', async ({ page }) => {
  await day(page, 'Monday').evaluate((input: HTMLInputElement) => input.click())
  await page.waitForTimeout(100)

  const { before, after } = await day(page, 'Friday').evaluate(async (input: HTMLInputElement) => {
    const prices = document.querySelector('.hour:nth-child(4) .cross-fade')!
    const strengths = () =>
      Object.fromEntries([...prices.children].map((e) => [e.textContent, Number(getComputedStyle(e).opacity)]))
    // Holds the fade still, so no time passes between the two readings.
    const held = prices.getAnimations({ subtree: true })
    for (const fade of held) fade.pause()
    const before = strengths()
    input.click()
    await Promise.resolve()
    const after = strengths()
    for (const fade of held) fade.play()
    return { before, after }
  })

  expect(Object.keys(before)).toEqual(['$11 to $17', '$10 to $14'])
  expect(before['$10 to $14']).toBeGreaterThan(0)
  expect(before['$10 to $14']).toBeLessThan(1)
  expect(after['$11 to $17']).toBeCloseTo(before['$11 to $17'], 1)
  expect(after['$10 to $14']).toBeCloseTo(before['$10 to $14'], 1)
  expect(after['$14 to $20']).toBeCloseTo(0, 1)

  // The words that were passed over do not linger.
  await expect(row(page, '7pm')).toHaveText('7pm$14 to $20')
})
