import { expect, test, type Page } from '@playwright/test'

const thursdayAt7 =
  "Hey, ordering at 7 tonight, right? Delivery's about to get expensive. Order before 6 and you'll save around $9."

const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const nudge = (page: Page) => page.locator('.nudge-message')
const mainButton = (page: Page) => page.locator('.opening-screen .main-button')
const actionLabel = (page: Page) => page.locator('.action-label')
const promise = (page: Page) => page.locator('.promise')
const option = (page: Page, name: string) => page.locator('.plan-screen').getByRole('radio', { name, exact: true })
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Skips hour by hour to the hour given, today. */
async function skipTo(page: Page, hour: number, from = 4) {
  for (let next = from + 1; next <= hour; next++) await skip(page, `to ${next}pm`)
}

async function skipToNextDay(page: Page, day: string, from = 4) {
  await skipTo(page, 10, from)
  await skip(page, `to ${day} 4pm`)
}

async function setPlan(page: Page, day?: string, time?: string) {
  await mainButton(page).tap()
  if (day) await option(page, day).tap()
  if (time) await option(page, time).tap()
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(mainButton(page)).toBeInViewport({ ratio: 1 })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a Thursday 7pm plan nudges at 5pm and not before', async ({ page }) => {
  await setPlan(page)
  for (let quarter = 0; quarter < 3; quarter++) {
    await skip(page, '15 min')
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, '15 min')
  await expect(nudge(page)).toHaveText(thursdayAt7)
  await expect(page.locator('.lock-date')).toHaveText('Thursday 24 December')
  await expect(page.locator('.lock-time')).toHaveText('5:00')
  await expect(page.locator('.nudge-age')).toHaveText('now')
  await expect(page.locator('.nudge')).toBeInViewport({ ratio: 1 })
  await expect(lockScreen(page).getByRole('button')).toHaveText(['Remind in 15 min', 'Got it'])
})

test('a Friday 8pm plan nudges on Friday, with its own time and saving', async ({ page }) => {
  await setPlan(page, 'Friday', '8pm')
  await skipTo(page, 5)
  await expect(lockScreen(page)).toBeHidden()
  await skipToNextDay(page, 'Fri', 5)
  await expect(lockScreen(page)).toBeHidden()
  await skipTo(page, 5)
  await expect(nudge(page)).toHaveText(thursdayAt7.replace('at 7', 'at 8').replace('$9', '$8'))
  await expect(page.locator('.lock-date')).toHaveText('Friday 25 December')
})

test('with no plan set, nothing nudges', async ({ page }) => {
  // Looking at a plan and going back sets nothing.
  await mainButton(page).tap()
  await page.getByRole('button', { name: 'Back' }).tap()
  for (let hour = 5; hour <= 10; hour++) {
    await skip(page, `to ${hour}pm`)
    await expect(lockScreen(page)).toBeHidden()
  }
})

test('an unanswered nudge ages, then leaves when the fee climbs at 6pm', async ({ page }) => {
  await setPlan(page)
  await skipTo(page, 5)
  for (const [time, age] of [['5:15', '15 min ago'], ['5:30', '30 min ago'], ['5:45', '45 min ago']]) {
    await skip(page, '15 min')
    await expect(page.locator('.lock-time')).toHaveText(time)
    await expect(page.locator('.nudge-age')).toHaveText(age)
  }
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
})

test('the top line stays on one line, and nothing drops, however long the nudge waits', async ({ page }) => {
  // The fee climbs latest in Punggol, so a nudge can wait there the longest.
  const plan = { area: 'Punggol', day: 'Thu', hour: 19, nudgeAt: 5340 }
  const kept = JSON.stringify({ time: 5340, area: 'Punggol', plans: [plan], seen: [] })
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', kept), kept)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  const places = () =>
    page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
      const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect()
      // Within the nudge, because reaching for the test control scrolls the page.
      const top = (selector: string) => Math.round(box(selector).top - box('.nudge').top)
      return { name: box('.nudge-app').height, message: top('.nudge-message'), buttons: top('.nudge-buttons') }
    })
  const start = await places()
  expect(start.name).toBe(24)
  for (const time of ['5:15', '5:30', '5:45', '6:00', '6:15', '6:30', '6:45']) {
    await skip(page, '15 min')
    await expect(page.locator('.lock-time')).toHaveText(time)
    expect(await places(), time).toEqual(start)
  }
  await expect(page.locator('.nudge-age')).toHaveText('1 hr ago')
  await skip(page, '15 min')
  await expect(lockScreen(page)).toBeHidden()
})

/** Skips to 5pm and records the lock screen and its nudge on every frame, until they stop. */
const recordArrival = (page: Page) =>
  page.evaluate(async () => {
    const lock = document.querySelector('.lock-screen')!
    document.querySelectorAll<HTMLElement>('.test-clock button')[1].click()
    const frames: { opacity: number; top: number }[] = []
    for (let index = 0; index < 40; index++) {
      await new Promise(requestAnimationFrame)
      const top = lock.querySelector('.nudge')!.getBoundingClientRect().top - lock.getBoundingClientRect().top
      frames.push({ opacity: Number(getComputedStyle(lock).opacity), top })
    }
    return frames
  })

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`the nudge glides in, or only fades with less motion (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion })
    await setPlan(page)
    const frames = await recordArrival(page)
    const end = frames.at(-1)!
    expect(end.opacity).toBe(1)
    expect(frames.filter(({ opacity }) => opacity > 0 && opacity < 1).length).toBeGreaterThan(2)
    const moving = frames.filter(({ top }) => Math.abs(top - end.top) > 0.5).length
    if (reducedMotion === 'reduce') expect(moving).toBe(0)
    else expect(moving).toBeGreaterThan(2)
  })
}

test('from 5pm the plan promises next week, and keeps to it', async ({ page }) => {
  await mainButton(page).tap()
  await skip(page, '15 min')
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm, while it's $4 to $6.")
  await skip(page, 'to 5pm')
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm next Thursday.")
  // Meals that are cheap by then can still be nudged about tonight, until their own hour.
  await option(page, '9pm').tap()
  await expect(promise(page)).toHaveText("Cheap by then. I'll nudge you when it's time.")
  await skipTo(page, 9, 5)
  await expect(promise(page)).toHaveText("I'll nudge you at 9pm next Thursday.")
  await option(page, 'Friday').tap()
  await option(page, '7pm').tap()
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm, while it's $5 to $7.")

  await option(page, 'Thursday').tap()
  await skip(page, 'to 10pm')
  await expect(promise(page)).toHaveText("I'll nudge you at 5pm next Thursday.")
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await expect(actionLabel(page)).toHaveText("I'll nudge you at 5pm next Thursday.")
  for (const day of ['Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu']) {
    await skip(page, `to ${day} 4pm`)
    await expect(actionLabel(page)).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
    await skip(page, 'to 5pm')
    if (day !== 'Thu') await expect(lockScreen(page)).toBeHidden()
    if (day !== 'Thu') await skipTo(page, 10, 5)
  }
  await expect(nudge(page)).toHaveText(thursdayAt7)
  await expect(page.locator('.lock-date')).toHaveText('Thursday 31 December')
})

test('the main button only offers to beat the climb while a nudge can still come before it', async ({ page }) => {
  await expect(mainButton(page)).toHaveText('Nudge me before it climbs')
  // From 5pm that evening's nudge time has gone, though the climb is still ahead.
  for (let hour = 5; hour <= 10; hour++) {
    await skip(page, `to ${hour}pm`)
    await expect(mainButton(page)).toHaveText('Nudge me next time')
  }
  await skip(page, 'to Fri 4pm')
  await expect(mainButton(page)).toHaveText('Nudge me before it climbs')
})

test('the line about a set plan stays on one line for every day and time', async ({ page }) => {
  for (const [day, time] of [['Wednesday', '10pm'], ['Wednesday', '7pm'], ['Thursday', '8pm']]) {
    await setPlan(page, day, time)
    await expect(actionLabel(page)).toHaveText(`${day} ${time}. I'll nudge you ${time === '10pm' ? 'then' : 'at 5pm'}.`)
    const { right, lines } = await actionLabel(page).evaluate((label) => {
      const text = label.querySelector('.cross-fade > span')!
      return { right: text.getBoundingClientRect().right, lines: text.getClientRects().length }
    })
    expect(lines).toBe(1)
    expect(right).toBeLessThanOrEqual(page.viewportSize()!.width - 24)
  }
})

test('the line between the buttons moves and fades with the button that folds away', async ({ page }) => {
  await setPlan(page)
  await skip(page, 'to 5pm')
  // One more skip, to 5:45, folds the button away: a reminder would come too late.
  for (let quarter = 0; quarter < 2; quarter++) await skip(page, '15 min')
  await page.waitForTimeout(400)
  const remind = page.locator('.remind')
  const fullWidth = (await remind.boundingBox())!.width

  /** How much darker the button's right edge is than the nudge around it. */
  const lineStrength = async () => {
    const box = (await remind.boundingBox())!
    // The top of the button, clear of both labels.
    const clip = { x: Math.round(box.x + box.width) - 3, y: Math.round(box.y) + 4, width: 6, height: 1 }
    const picture = (await page.screenshot({ clip, scale: 'css' })).toString('base64')
    return page.evaluate(async (picture) => {
      const image = new Image()
      image.src = `data:image/png;base64,${picture}`
      await image.decode()
      const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      canvas.drawImage(image, 0, 0)
      const reds = canvas.getImageData(0, 0, image.width, 1).data.filter((_, index) => index % 4 === 0)
      return Math.max(...reds) - Math.min(...reds)
    }, picture)
  }
  const strengths = [await lineStrength()]
  expect(strengths[0]).toBeGreaterThan(20)

  // Folds it away with the change held still, then looks at a few moments of it.
  await page.getByRole('button', { name: 'Skip 15 min' }).evaluate((button: HTMLElement) => {
    button.click()
    return Promise.resolve().then(() => {
      for (const change of document.querySelector('.nudge-buttons')!.getAnimations({ subtree: true })) change.pause()
    })
  })
  for (const time of [30, 80]) {
    await page.locator('.nudge-buttons').evaluate((buttons, time) => {
      for (const change of buttons.getAnimations({ subtree: true })) change.currentTime = time
    }, time)
    expect((await remind.boundingBox())!.width).toBeLessThan(fullWidth - 10)
    strengths.push(await lineStrength())
  }
  expect(strengths[1]).toBeLessThan(strengths[0])
  expect(strengths[2]).toBeLessThan(strengths[1])
  expect(strengths[2]).toBeGreaterThan(3)
})
