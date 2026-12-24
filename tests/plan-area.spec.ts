import { expect, test, type Locator, type Page } from '@playwright/test'
import type { Area } from '../src/areas'

const opening = (page: Page) => page.locator('.opening-screen')
const line = (page: Page) => page.locator('.action-label')
const seePlans = (page: Page) => page.locator('.see-plans')
const row = (page: Page, index = 0) => page.locator('.plan').nth(index)
const change = (page: Page) => page.locator('.change-screen')
const message = (page: Page) => page.locator('.nudge-message')
const tags = (page: Page) => page.locator('.area-tag').filter({ hasText: /./ })
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function choose(page: Page, name: Area) {
  await page.locator('.area').tap()
  await settle(page)
  await page.locator('.area-screen').getByRole('button', { name }).tap()
  await settle(page)
}

async function setPlan(page: Page, day = 'Thursday', time = '7pm') {
  await opening(page).locator('.main-button').tap()
  await settle(page)
  for (const name of [day, time]) await page.locator('.plan-screen').getByRole('radio', { name, exact: true }).tap()
  await page.locator('.plan-screen .main-button').tap()
  await settle(page)
}

async function openPlans(page: Page) {
  await seePlans(page).tap()
  await settle(page)
}

/** Opens the app with this kept from before. */
async function start(page: Page, kept: object) {
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', JSON.stringify(kept)), kept)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
}

const thursday = 3 * 24 * 60
const jurongTonight = { area: 'Jurong East', day: 'Thu', hour: 19, nudgeAt: thursday + 17 * 60 }

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a plan for another area says so on every screen it is on', async ({ page }) => {
  await choose(page, 'Bedok')
  await setPlan(page)
  await expect(tags(page)).toHaveCount(0)
  await choose(page, 'Tampines')

  await expect(line(page).locator('.area-tag')).toHaveText('Bedok')
  await expect(line(page).locator('p')).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
  await expect(seePlans(page)).toHaveAccessibleName("Thursday 7pm. I'll nudge you at 5pm. Bedok. See your plans")

  await openPlans(page)
  await expect(row(page).locator('.area-tag')).toHaveText('Bedok')
  await expect(row(page).getByRole('button')).toHaveCount(2)
  await expect(row(page).getByRole('button', { name: 'Cancel Thursday 7pm in Bedok' })).toBeVisible()

  await row(page).getByRole('button', { name: 'Change Thursday 7pm in Bedok' }).tap()
  await settle(page)
  await expect(change(page).locator('.area-tag')).toHaveText('Bedok')
  await expect(change(page).getByRole('heading', { name: 'When are you eating?' })).toHaveAccessibleDescription('Bedok')
  await change(page).getByRole('radio', { name: '8pm' }).tap()
  await change(page).locator('.main-button').tap()
  await settle(page)
  await expect(row(page).locator('.area-tag')).toHaveText('Bedok')
})

test('the nudge and the reminder name the other area', async ({ page }) => {
  await choose(page, 'Bedok')
  await setPlan(page)
  await choose(page, 'Tampines')
  await skip(page, 'to 5pm')
  await expect(message(page)).toHaveText(
    "Hey, dinner at 7 tonight in Bedok, right? Delivery's about to get expensive. Order by 5:30 and you'll save around $8.",
  )
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await expect(line(page).locator('.area-tag')).toHaveText('Bedok')
  await expect(page.locator('.lock-screen')).toBeHidden({ timeout: 6000 })
  await openPlans(page)
  await expect(row(page).locator('.plan-promise')).toHaveText("I'll nudge you again at 5:15pm.")
  await expect(row(page).locator('.area-tag')).toHaveText('Bedok')
  await skip(page, '15 min')
  await expect(message(page)).toHaveText(
    "Me again. 15 minutes left before the fee climbs in Bedok. Order by 5:30 and you'll save around $8.",
  )
})

test('so do the nudge when waiting is fine, and the ones where the fee climbs later', async ({ page }) => {
  const plan = { ...jurongTonight, hour: 22, nudgeAt: thursday + 22 * 60 }
  await start(page, { time: thursday + 21 * 60, area: 'Tampines', plans: [plan], seen: [] })
  await skip(page, 'to 10pm')
  await expect(message(page)).toHaveText(
    "Hey, dinner at 10 tonight in Jurong East, right? Delivery's cheap now, usually $4 to $6. Good time to order.",
  )

  const punggol = { ...jurongTonight, area: 'Punggol' }
  await start(page, { time: thursday + 17 * 60, area: 'Tampines', plans: [punggol], seen: [] })
  await expect(message(page)).toHaveText(
    "Hey, dinner at 7 tonight in Punggol, right? The fee climbs around 7. Order before then and you'll save around $7.",
  )
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await skip(page, '15 min')
  await expect(message(page)).toHaveText(
    "Me again. The fee climbs around 7 in Punggol. Order before then and you'll save around $7.",
  )
})

test('changing the area back and forth only changes whether the area is named', async ({ page }) => {
  const words = async () => {
    const label = await line(page).locator('p').innerText()
    await openPlans(page)
    const rows = await page.locator('.plan-title, .plan-range, .plan-promise').allInnerTexts()
    const named = await page.locator('.plan .area-tag').allInnerTexts()
    await page.locator('.plans-screen .back').tap()
    await settle(page)
    return { label, rows, named }
  }
  await setPlan(page)
  await choose(page, 'Orchard')
  await setPlan(page, 'Friday')
  const inOrchard = await words()
  await choose(page, 'Tampines')
  const inTampines = await words()
  await choose(page, 'Orchard')
  expect(inOrchard.named).toEqual(['Tampines', ''])
  expect(inTampines).toEqual({ ...inOrchard, named: ['', 'Orchard'] })
  expect(await words()).toEqual(inOrchard)
})

test('the area above the opening line folds away and fades, and the line stays put', async ({ page }) => {
  const friday = { area: 'Tampines', day: 'Fri', hour: 19, nudgeAt: thursday + (24 + 17) * 60 }
  const reminder = { plan: jurongTonight, at: thursday + 17 * 60 + 15 }
  await start(page, { time: thursday + 17 * 60, area: 'Tampines', plans: [friday], reminder, seen: [] })
  await expect(line(page).locator('.area-tag')).toHaveText('Jurong East')
  const frames = await page.evaluate(async () => {
    const frames: { height: number; opacity: number; bottom: number }[] = []
    const fold = document.querySelector('.reminder-area')!
    // Skips past the reminder's last moment, so that Friday's plan is next.
    document.querySelectorAll<HTMLElement>('.test-clock button')[1].click()
    for (let frame = 0; frame < 40; frame++) {
      await new Promise(requestAnimationFrame)
      const leaving = fold.querySelector('.leaving')
      frames.push({
        height: fold.getBoundingClientRect().height,
        opacity: leaving ? Number(getComputedStyle(leaving).opacity) : 0,
        bottom: document.querySelector('.action-label')!.getBoundingClientRect().bottom,
      })
    }
    return frames
  })
  expect(frames.filter(({ height }) => height > 1 && height < 21).length).toBeGreaterThan(2)
  expect(frames.filter(({ opacity }) => opacity > 0.05 && opacity < 0.95).length).toBeGreaterThan(2)
  expect(frames.at(-1)!.height).toBe(0)
  for (const { bottom } of frames) expect(bottom).toBeCloseTo(frames[0].bottom, 0)
})

test('the longest words fit on one line everywhere', async ({ page }) => {
  const { width } = page.viewportSize()!
  const inside = async (words: Locator) => {
    const { x, width: wide, height } = (await words.boundingBox())!
    expect(height).toBeLessThan(26)
    expect(x).toBeGreaterThanOrEqual(23.9)
    expect(x + wide).toBeLessThanOrEqual(width - 23.9)
    return { left: x, right: x + wide }
  }
  const wednesday = { ...jurongTonight, day: 'Wed', nudgeAt: thursday + (6 * 24 + 17) * 60 }
  const nextThursday = { ...jurongTonight, nudgeAt: jurongTonight.nudgeAt + 7 * 24 * 60 }
  const reminder = { plan: jurongTonight, at: thursday + 17 * 60 + 15 }
  const kept = { time: thursday + 17 * 60, area: 'Tampines', plans: [wednesday, nextThursday], seen: [] }
  for (const [saved, words] of [
    [{ ...kept, reminder }, "I'll nudge you again at 5:15pm."],
    [kept, "Wednesday 7pm. I'll nudge you at 5pm."],
    [{ ...kept, plans: [nextThursday] }, "I'll nudge you at 5pm next Thursday."],
  ] as const) {
    await start(page, saved)
    await expect(line(page).locator('p')).toHaveText(words)
    await inside(line(page).locator('.area-tag .cross-fade'))
    const { right } = await inside(line(page).locator('p'))
    expect(right).toBeLessThan((await opening(page).locator('.forward-icon').boundingBox())!.x - 4)
    // The whole of it can be tapped.
    const label = (await line(page).boundingBox())!
    const target = (await seePlans(page).boundingBox())!
    expect(target.y).toBeLessThanOrEqual(label.y)
    expect(target.height).toBeGreaterThanOrEqual(label.height)
  }

  await start(page, { ...kept, reminder })
  await openPlans(page)
  for (let index = 0; index < 3; index++) {
    const { left, right } = await inside(row(page, index).locator('.area-tag .cross-fade'))
    expect(right).toBeCloseTo(width - 24, 0)
    const cancel = (await row(page, index).locator('.cancel-plan').boundingBox())!
    expect(cancel.x + cancel.width).toBeLessThan(left - 12)
  }
  await row(page, 1).locator('.change-plan').tap()
  await settle(page)
  const { left, right } = await inside(change(page).locator('.area-tag .cross-fade'))
  const back = (await change(page).locator('.back').boundingBox())!
  expect(left).toBeGreaterThanOrEqual(back.x + back.width)
  expect(right).toBeLessThan((await change(page).locator('.chip').boundingBox())!.x - 8)
})

test('tapping the area opens what it is about', async ({ page }) => {
  const plan = { ...jurongTonight, day: 'Fri', nudgeAt: thursday + (24 + 17) * 60 }
  await start(page, { time: thursday + 16 * 60, area: 'Tampines', plans: [plan], seen: [] })
  const tapMiddle = async (words: Locator) => {
    const { x, y, width, height } = (await words.boundingBox())!
    await page.touchscreen.tap(x + width / 2, y + height / 2)
    await settle(page)
  }
  await tapMiddle(line(page).locator('.area-tag .cross-fade'))
  await expect(page.getByRole('heading', { name: 'Your plans' })).toBeFocused()
  await tapMiddle(row(page).locator('.area-tag .cross-fade'))
  await expect(change(page).getByRole('heading', { name: 'When are you eating?' })).toBeFocused()
})
