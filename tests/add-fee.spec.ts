import { expect, test, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const screen = (page: Page) => page.locator('.fee-screen')
const line = (page: Page) => page.locator('.add-fee')
const heading = (page: Page) => page.getByRole('heading', { name: 'What fee do you see?' })
const slider = (page: Page) => page.getByRole('slider', { name: 'Fee you see' })
const number = (page: Page) => page.locator('.fee-seen-number')
const less = (page: Page) => page.getByRole('button', { name: '$1 less' })
const more = (page: Page) => page.getByRole('button', { name: '$1 more' })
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
  await slider(page).fill(String(fee))
  await save(page).tap()
  await settle(page)
}

/** Where the marker's middle is on the slider, in dollars. */
async function markerFee(page: Page) {
  await settle(page)
  const track = (await page.locator('.fee-track').boundingBox())!
  const marker = (await page.locator('.fee-marker').boundingBox())!
  return ((marker.x - track.x) / (track.width - marker.width)) * 30
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('the way in is a quiet line under the hours, and nothing else there takes a fee', async ({ page }) => {
  // A plan for another area makes the block at the bottom as high as it gets.
  await page.evaluate(() =>
    localStorage.setItem(
      'price-bodyguard',
      '{"time":5280,"area":"Tampines","plans":[{"day":"Thu","hour":19,"nudgeAt":5340,"area":"Bedok"}]}',
    ),
  )
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  await expect(opening(page).locator('.reminder-area')).toHaveText('Bedok')
  for (const words of ['Seeing a different fee?', 'You saw $30. Change it']) {
    if (words.startsWith('You')) await saveFee(page, 30)
    await expect(line(page)).toHaveText(words)
    await opening(page).evaluate((it) => it.scrollTo(0, it.scrollHeight))
    const place = await opening(page).evaluate((screen) => {
      const box = (selector: string) => screen.querySelector(selector)!.getBoundingClientRect()
      const { left, top, bottom, height } = box('.add-fee')
      const { height: textHeight, right } = box('.add-fee .cross-fade')
      return {
        left, top, bottom, height, textHeight, right,
        times: box('.hour:last-child .hour-time').left,
        hoursEnd: box('.hours').bottom,
        fade: box('.action').top - 24,
        underAdvice: screen.querySelector('.advice')!.nextElementSibling!.className,
      }
    })
    expect(place.left).toBe(place.times)
    expect(place.top).toBeGreaterThanOrEqual(place.hoursEnd)
    expect(place.top - place.hoursEnd).toBeLessThan(4)
    expect(place.bottom).toBeLessThanOrEqual(place.fade + 0.5)
    expect(place.height).toBeGreaterThanOrEqual(44)
    expect(place.textHeight).toBeLessThan(26)
    expect(place.right).toBeLessThanOrEqual(page.viewportSize()!.width - 24)
    expect(place.underAdvice).toContain('day-picker')
    for (const [colorScheme, grey] of [['light', 'rgb(87, 96, 106)'], ['dark', 'rgb(172, 165, 154)']] as const) {
      await page.emulateMedia({ colorScheme })
      await expect(line(page)).toHaveCSS('color', grey)
    }
    await page.emulateMedia({ colorScheme: 'light' })
    await settle(page)
  }
  await expect(opening(page).locator('input:not([type=radio]), select, textarea, [role=slider]')).toHaveCount(0)
})

test('it slides forward, starts at the usual fee, and going back adds nothing', async ({ page }) => {
  await line(page).tap()
  const places = await page.evaluate(async () => {
    const places: number[] = []
    for (let frame = 0; frame < 30; frame++) {
      places.push(document.querySelector('.fee-screen')!.getBoundingClientRect().x)
      await new Promise(requestAnimationFrame)
    }
    return places
  })
  expect(places.filter((x) => x > 1).length).toBeGreaterThan(2)
  expect(places.at(-1)).toBeCloseTo(0, 0)
  await expect(heading(page)).toBeFocused()
  await expect(number(page)).toHaveText('$4')
  await expect(page.locator('.usual-fee')).toHaveText('Usual fee right now, $3 to $5')
  expect(await markerFee(page)).toBeCloseTo(4, 0)

  await more(page).tap()
  await screen(page).getByRole('button', { name: 'Back' }).tap()
  await settle(page)
  await expect(line(page)).toHaveText('Seeing a different fee?')
  await expect(line(page)).toBeFocused()
  expect((await stored(page)).seen).toEqual([])
  await open(page)
  await expect(number(page)).toHaveText('$4')
})

test('the slider and both buttons change the fee, from $0 to $30', async ({ page }) => {
  await open(page)
  await more(page).tap()
  await more(page).tap()
  await less(page).tap()
  await expect(number(page)).toHaveText('$5')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '$5')

  const box = (await slider(page).boundingBox())!
  for (const [part, fee] of [[0.999, 30], [0.5, 15], [0.001, 0]]) {
    await page.touchscreen.tap(box.x + box.width * part, box.y + box.height / 2)
    await settle(page)
    await expect(number(page)).toHaveText(`$${fee}`)
    expect(await markerFee(page)).toBeCloseTo(fee, 0)
  }
  // At either end the button does nothing, and Playwright only taps it when told to.
  await less(page).tap({ force: true })
  await expect(number(page)).toHaveText('$0')
  await slider(page).fill('30')
  await more(page).tap({ force: true })
  await expect(number(page)).toHaveText('$30')
})

test('while dragging, the number and marker keep up with the finger', async ({ page }) => {
  await open(page)
  const box = (await slider(page).boundingBox())!
  const y = box.y + box.height / 2
  const x = (fee: number) => box.x + 14 + (fee / 30) * (box.width - 28)
  await page.mouse.move(x(4), y)
  await page.mouse.down()
  for (const fee of [8, 14, 22]) {
    await page.mouse.move(x(fee), y)
    await expect(number(page)).toHaveText(`$${fee}`)
    await settle(page)
    const marker = (await page.locator('.fee-marker').boundingBox())!
    expect(Math.abs(marker.x + marker.width / 2 - x(fee))).toBeLessThan(2)
  }
  await page.mouse.up()
  await expect(page.locator('.fee-seen')).not.toHaveClass(/dragging/)
  await less(page).tap()
  await expect(number(page)).toHaveText('$21')
})

/** Sends real touches to the slider, one a frame, and gives where the finger and the marker's middle are in each. */
async function touchSlider(page: Page, touches: { x: number; lift?: boolean }[]) {
  const box = (await slider(page).boundingBox())!
  const y = box.y + box.height / 2
  const devTools = await page.context().newCDPSession(page)
  const middle = () =>
    page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      const { x, width } = document.querySelector('.fee-marker')!.getBoundingClientRect()
      return x + width / 2
    })
  const places = [{ finger: NaN, marker: await middle() }]
  for (const [i, { x, lift }] of touches.entries()) {
    const type = lift ? 'touchEnd' : i === 0 ? 'touchStart' : 'touchMove'
    await devTools.send('Input.dispatchTouchEvent', { type, touchPoints: lift ? [] : [{ x, y }] })
    places.push({ finger: x, marker: await middle() })
  }
  return places
}

test('the marker stays under a slow finger and glides to the nearest dollar when let go', async ({ page }) => {
  await open(page)
  const box = (await slider(page).boundingBox())!
  const x = (fee: number) => box.x + 14 + (fee / 30) * (box.width - 28)
  // Two pixels at a time, and let go between two dollars.
  const moves = Array.from({ length: 60 }, (_, i) => ({ x: x(4) + i * 2 }))
  const end = moves.at(-1)!.x
  const places = await touchSlider(page, [...moves, { x: end, lift: true }])
  // From the very first move: the browser's own slider waits for some 15 px and then hops.
  for (const { finger, marker } of places.slice(1, -1)) expect(Math.abs(finger - marker)).toBeLessThan(3)
  const nearest = Math.round(((end - x(0)) / (x(30) - x(0))) * 30)
  expect(await markerFee(page)).toBeCloseTo(nearest, 1)
  await expect(number(page)).toHaveText(`$${nearest}`)
  await expect(slider(page)).toHaveValue(String(nearest))

  await slider(page).press('ArrowRight')
  await expect(number(page)).toHaveText(`$${nearest + 1}`)
})

test('a short drag keeps what it picked, and scrolling the page over the slider picks nothing', async ({ page }) => {
  await open(page)
  const box = (await slider(page).boundingBox())!
  const x = box.x + 14 + (4 / 30) * (box.width - 28)
  // Less than the browser's own slider needs to start, and more than one dollar.
  const short = Array.from({ length: 13 }, (_, i) => ({ x: x + i }))
  await touchSlider(page, [...short, { x: x + 12, lift: true }])
  await settle(page)
  await expect(number(page)).toHaveText('$5')
  await expect(slider(page)).toHaveValue('5')

  const devTools = await page.context().newCDPSession(page)
  const y = box.y + box.height / 2
  const far = box.x + box.width * 0.7
  await devTools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: far, y }] })
  for (let i = 1; i <= 30; i++) {
    await devTools.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: far + i / 5, y: y - i * 4 }] })
  }
  await devTools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await settle(page)
  await expect(number(page)).toHaveText('$5')
  await expect(page.locator('.fee-seen')).not.toHaveClass(/held/)
})

test('a finger that lands far from the marker is caught up with, without a jump', async ({ page }) => {
  await open(page)
  const box = (await slider(page).boundingBox())!
  const far = box.x + box.width * 0.8
  const places = await touchSlider(
    page,
    Array.from({ length: 40 }, (_, i) => ({ x: far - i })),
  )
  const steps = places.slice(1).map(({ marker }, i) => Math.abs(marker - places[i].marker))
  const way = Math.abs(far - places[0].marker)
  expect(way).toBeGreaterThan(150)
  expect(Math.max(...steps)).toBeLessThan(way / 2)
  expect(Math.abs(places.at(-1)!.finger - places.at(-1)!.marker)).toBeLessThan(2)
})

test('a saved fee shows until the hour is over, and saving again changes it', async ({ page }) => {
  await saveFee(page, 22)
  await expect(line(page)).toHaveText('You saw $22. Change it')
  await expect(line(page)).toBeFocused()
  await skip(page, '15 min')
  await open(page)
  await expect(number(page)).toHaveText('$22')
  await less(page).tap()
  await save(page).tap()
  await expect(line(page)).toHaveText('You saw $21. Change it')
  expect((await stored(page)).seen).toEqual([{ area: 'Tampines', at: 5295, fee: 21 }])

  await skip(page, 'to 5pm')
  await expect(line(page)).toHaveText('Seeing a different fee?')
  await saveFee(page, 9)
  expect((await stored(page)).seen).toHaveLength(2)
})

test('it survives a reload with the plans, nothing else changes, and Start over clears it', async ({ page }) => {
  const requests: string[] = []
  await page.evaluate(() =>
    localStorage.setItem('price-bodyguard', '{"time":5280,"plans":[{"day":"Thu","hour":19,"nudgeAt":5340}]}'),
  )
  await page.reload()
  await expect(page.locator('.action-label')).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
  const usual = await opening(page).locator('.hours').innerText()
  page.on('request', (request) => requests.push(request.url()))
  await saveFee(page, 25)
  expect(requests).toEqual([])
  await expect(page.locator('.fee-now-range')).toHaveText('$3 to $5')
  expect(await opening(page).locator('.hours').innerText()).toBe(usual)

  await page.reload()
  await expect(line(page)).toHaveText('You saw $25. Change it')
  await expect(opening(page).locator('.action-label')).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
  await skip(page, 'to 5pm')
  await expect(page.locator('.nudge-message')).toContainText('save around $9.')
  await page.getByRole('button', { name: 'Start over' }).tap()
  await expect(line(page)).toHaveText('Seeing a different fee?')
})

test('a nudge that comes meanwhile gives the screen back as it was left', async ({ page }) => {
  await page.locator('.opening-screen .main-button').tap()
  await settle(page)
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await settle(page)
  await open(page)
  await slider(page).fill('18')
  await skip(page, 'to 5pm')
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(heading(page)).toBeFocused({ timeout: 6000 })
  await expect(number(page)).toHaveText('$18')
  await expect(page.locator('.usual-fee')).toHaveText('Usual fee right now, $4 to $6')
})

test('everything is on one line, fits and is easy to tap', async ({ page }) => {
  await saveFee(page, 30)
  const edge = page.viewportSize()!.width - 24
  const words = (await line(page).boundingBox())!
  expect(words.height).toBeGreaterThanOrEqual(44)
  expect(words.x + words.width).toBeLessThanOrEqual(edge)
  expect((await line(page).locator('.cross-fade').boundingBox())!.height).toBeLessThan(26)

  // The dearest hour, with the longest range.
  await page.evaluate(() => localStorage.setItem('price-bodyguard', '{"time":8340,"plans":[]}'))
  await page.reload()
  await open(page)
  await expect(page.locator('.usual-fee')).toHaveText('Usual fee right now, $15 to $23')
  await expect(page.locator('.usual-bar')).toHaveClass(/expensive/)
  expect(await screen(page).evaluate((it) => [it.scrollHeight <= it.clientHeight, it.scrollWidth <= it.clientWidth])).toEqual([true, true])
  expect((await page.locator('.usual-fee').boundingBox())!.height).toBeLessThan(26)
  for (const control of [less(page), more(page), slider(page), save(page)]) {
    const box = (await control.boundingBox())!
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(box.x + box.width).toBeLessThanOrEqual(edge + 0.5)
  }
})

test('it works by keyboard', async ({ page }) => {
  const press = async (...keys: string[]) => {
    for (const key of keys) await page.keyboard.press(key)
    await settle(page)
  }
  // The area and the days come first.
  await press('Tab', 'Tab', 'Tab')
  await expect(line(page)).toBeFocused()
  await expect(line(page).locator('.cross-fade')).toHaveCSS('outline-style', 'solid')
  // On a small phone it starts behind the main button. Only the list scrolls for it, not the page.
  expect(await page.evaluate(() => scrollY)).toBe(0)
  const { ring, fade } = await page.evaluate(() => ({
    ring: document.querySelector('.add-fee .cross-fade')!.getBoundingClientRect().bottom + 6,
    fade: document.querySelector('.opening-screen .action')!.getBoundingClientRect().top - 24,
  }))
  expect(ring).toBeLessThanOrEqual(fade)
  await press('Enter', 'Tab')
  await expect(less(page)).toBeFocused()
  await expect(less(page)).toHaveCSS('outline-style', 'solid')
  await press('Enter', 'Tab', 'Tab')
  await expect(slider(page)).toBeFocused()
  await expect(page.locator('.fee-marker')).toHaveCSS('outline-style', 'solid')
  await press('ArrowRight', 'ArrowRight', 'Tab', 'Enter')
  await expect(line(page)).toHaveText('You saw $5. Change it')
  await expect(line(page)).toBeFocused()
})

test('with less motion it only fades', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.evaluate(() => {
    const animated = new Set<string>()
    document.addEventListener('transitionrun', (event) => animated.add(event.propertyName))
    Object.assign(window, { animated })
  })
  await open(page)
  await more(page).tap()
  await settle(page)
  await skip(page, 'to 5pm')
  await settle(page)
  await save(page).tap()
  await settle(page)
  const animated = await page.evaluate(() => [...(window as unknown as { animated: Set<string> }).animated])
  expect(animated).toContain('opacity')
  expect(animated.filter((property) => !['opacity', 'visibility', 'color', 'background-color'].includes(property))).toEqual([])
})
