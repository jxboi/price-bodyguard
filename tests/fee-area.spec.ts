import { expect, test, type Page } from '@playwright/test'
import type { Area } from '../src/areas'

const line = (page: Page) => page.locator('.add-fee')
const number = (page: Page) => page.locator('.fee-seen-number')
const slider = (page: Page) => page.getByRole('slider', { name: 'Fee you see' })
const remove = (page: Page) => page.locator('.remove-fee')
const save = (page: Page) => page.getByRole('button', { name: 'Save fee' })
const option = (page: Page, name: Area) => page.locator('.area-screen').getByRole('button', { name })
const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('price-bodyguard')!))

const offer = 'Seeing a different fee?'
const saw = (fee: number) => `You saw $${fee}. Change it`

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function choose(page: Page, name: Area) {
  await page.locator('.area').tap()
  await settle(page)
  await option(page, name).tap()
  await settle(page)
}

async function open(page: Page) {
  await line(page).tap()
  await settle(page)
}

async function back(page: Page) {
  await page.locator('.fee-screen').getByRole('button', { name: 'Back' }).tap()
  await settle(page)
}

async function saveFee(page: Page, fee: number) {
  await open(page)
  await slider(page).fill(String(fee))
  await save(page).tap()
  await settle(page)
}

/** Opens the app with this kept from before. */
async function start(page: Page, kept: object) {
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', JSON.stringify(kept)), kept)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
}

const thursday4pm = 5280

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a fee shows only in the area it was seen in', async ({ page }) => {
  await choose(page, 'Bedok')
  await saveFee(page, 22)
  await expect(line(page)).toHaveText(saw(22))

  await choose(page, 'Tampines')
  await expect(line(page)).toHaveText(offer)
  await open(page)
  // It starts from the usual fee here, and there is nothing to remove.
  await expect(number(page)).toHaveText('$4')
  await expect(remove(page)).toBeHidden()
  await back(page)

  await choose(page, 'Bedok')
  await expect(line(page)).toHaveText(saw(22))
  await open(page)
  await expect(number(page)).toHaveText('$22')
  await expect(remove(page)).toBeVisible()
})

test('in one hour each area holds its own, and changing or removing one leaves the others', async ({ page }) => {
  await saveFee(page, 9)
  await choose(page, 'Bedok')
  await saveFee(page, 22)
  await choose(page, 'Orchard')
  await saveFee(page, 30)
  await saveFee(page, 28)
  const at = thursday4pm
  const tampines = { area: 'Tampines', at, fee: 9 }
  const bedok = { area: 'Bedok', at, fee: 22 }
  const orchard = { area: 'Orchard', at, fee: 28 }
  expect((await stored(page)).seen).toEqual([tampines, bedok, orchard])

  await choose(page, 'Bedok')
  await open(page)
  await remove(page).tap()
  await settle(page)
  await expect(line(page)).toHaveText(offer)
  expect((await stored(page)).seen).toEqual([tampines, orchard])

  // Each is still there with its area once the app is opened again.
  await page.reload()
  await expect(line(page)).toHaveText(offer)
  await choose(page, 'Tampines')
  await expect(line(page)).toHaveText(saw(9))
  await choose(page, 'Orchard')
  await expect(line(page)).toHaveText(saw(28))
})

test('fees added before there were areas count as Tampines, whatever area is in use', async ({ page }) => {
  const seen = [
    { at: thursday4pm, fee: 22 },
    { at: thursday4pm + 60, fee: 12 },
  ]
  await start(page, { time: thursday4pm + 75, area: 'Bedok', plans: [], seen })
  await expect(line(page)).toHaveText(offer)
  await saveFee(page, 7)
  await choose(page, 'Tampines')
  await expect(line(page)).toHaveText(saw(12))
  expect((await stored(page)).seen).toEqual([
    ...seen.map((fee) => ({ ...fee, area: 'Tampines' })),
    { area: 'Bedok', at: thursday4pm + 75, fee: 7 },
  ])
})

test('the usual fees stay the sample prices, whatever was added', async ({ page }) => {
  const opening = page.locator('.opening-screen')
  const usual = async () => [
    await page.locator('.fee-now-range').innerText(),
    await opening.locator('.advice').innerText(),
    ...(await opening.locator('.hour-range').allInnerTexts()),
  ]
  await choose(page, 'Bedok')
  const before = await usual()
  expect(before[0]).toBe('$2 to $4')
  await saveFee(page, 30)
  expect(await usual()).toEqual(before)
  await open(page)
  await expect(page.locator('.usual-fee')).toHaveText('Usual fee right now, $2 to $4')
  await back(page)
  await page.locator('.area').tap()
  await expect(option(page, 'Bedok')).toContainText('$2 to $4')
})

/**
 * Picks Tampines and gives, for every frame until well after the end, where each line
 * of words is on its screen, how strong it is, and where the days above it are.
 */
const followPick = (page: Page) =>
  page.evaluate(async () => {
    const screen = document.querySelector('.opening-screen')!
    const place = (element: Element) => {
      const from = screen.getBoundingClientRect()
      const { left, top } = element.getBoundingClientRect()
      return { left: left - from.left, top: top - from.top }
    }
    const frames = []
    document.querySelector<HTMLElement>('.areas li:last-child button')!.click()
    const began = performance.now()
    while (performance.now() - began < 700) {
      await new Promise(requestAnimationFrame)
      frames.push({
        words: [...document.querySelectorAll('.add-fee .cross-fade > *')].map((it) => ({
          ...place(it),
          text: it.textContent,
          opacity: Number(getComputedStyle(it).opacity),
        })),
        days: place(screen.querySelector('.day-picker')!),
      })
    }
    return frames
  })

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  for (const fee of [undefined, 9]) {
    const words = fee ? saw(fee) : offer
    test(`the words fade to "${words}" in place, with motion set to ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      const seen = [{ area: 'Bedok', at: thursday4pm, fee: 22 }]
      if (fee) seen.push({ area: 'Tampines', at: thursday4pm, fee })
      await start(page, { time: thursday4pm, area: 'Bedok', plans: [], seen })
      await page.locator('.area').tap()
      await settle(page)
      const frames = await followPick(page)

      const end = frames.at(-1)!
      expect(end.words).toEqual([expect.objectContaining({ text: words, opacity: 1 })])
      const midway = frames.filter((frame) => frame.words.some(({ opacity }) => opacity > 0.05 && opacity < 0.95))
      expect(midway.length).toBeGreaterThan(2)
      for (const frame of frames) {
        expect(Math.abs(frame.days.top - end.days.top)).toBeLessThan(0.5)
        for (const { left, top } of frame.words) {
          expect(Math.abs(left - end.words[0].left)).toBeLessThan(0.5)
          expect(Math.abs(top - end.words[0].top)).toBeLessThan(0.5)
        }
      }
    })
  }
}
