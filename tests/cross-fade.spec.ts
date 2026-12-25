import { expect, test, type Page } from '@playwright/test'

const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

/** Opens the app with this kept from before. */
async function start(page: Page, kept: object) {
  await page.goto('/')
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', JSON.stringify(kept)), kept)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
}

const thursday = 3 * 24 * 60
const at4pm = { time: thursday + 16 * 60, area: 'Tampines', plans: [], seen: [] }

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  for (const [from, to] of [['Jurong East', 'Bedok'], ['Bedok', 'Jurong East']]) {
    test(`the area's name fades from ${from} to ${to} in place, with motion set to ${reducedMotion}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      await start(page, { ...at4pm, area: from })
      await page.locator('.area').tap()
      await settle(page)
      const frames = await page.evaluate(async (to) => {
        const frames: { left: number; top: number; opacity: number }[] = []
        ;[...document.querySelectorAll<HTMLElement>('.area-option')].find((area) => area.textContent!.includes(to))!.click()
        const start = performance.now()
        // Goes on past the fade, to when the old name is gone.
        while (performance.now() - start < 700) {
          await new Promise(requestAnimationFrame)
          const words = document.querySelector('.area .cross-fade > :not(.leaving)')!
          // The text itself, because its element can be wider. It is measured from
          // the pin, because the whole screen slides in.
          const range = document.createRange()
          range.selectNodeContents(words.firstChild!)
          const text = range.getBoundingClientRect()
          const pin = document.querySelector('.area .pin')!.getBoundingClientRect()
          const opacity = Number(getComputedStyle(words).opacity)
          frames.push({ left: text.left - pin.right, top: text.top - pin.top, opacity })
        }
        return frames
      }, to)
      expect(frames.filter(({ opacity }) => opacity > 0.05 && opacity < 0.95).length).toBeGreaterThan(2)
      const end = frames.at(-1)!
      expect(end.opacity).toBe(1)
      for (const { left, top } of frames) {
        expect(Math.abs(left - end.left)).toBeLessThan(0.5)
        expect(Math.abs(top - end.top)).toBeLessThan(0.5)
      }
    })
  }
}

/**
 * Every changing text on the current screen that would move when words it shares its
 * place with come or go: none at all, a short one, or one longer than itself.
 */
const wordsThatMove = (page: Page) =>
  page.evaluate(() => {
    const moved: string[] = []
    const found: string[] = []
    for (const fade of document.querySelectorAll('.cross-fade')) {
      const words = fade.firstElementChild
      if (fade.closest('[inert]') || !words?.firstChild) continue
      const place = () => {
        const range = document.createRange()
        range.selectNodeContents(words.firstChild!)
        const { left, top } = range.getBoundingClientRect()
        return { left, top }
      }
      const name = `${fade.parentElement!.className || fade.parentElement!.tagName}: ${words.textContent}`
      found.push(name)
      const alone = place()
      for (const other of ['', '$1', `${words.textContent}0`]) {
        for (const side of ['prepend', 'append'] as const) {
          const leaving = document.createElement('span')
          leaving.className = 'leaving'
          leaving.textContent = other
          fade[side](leaving)
          const { left, top } = place()
          leaving.remove()
          const [x, y] = [left - alone.left, top - alone.top]
          if (Math.hypot(x, y) > 0.5) moved.push(`${name}, ${side} "${other}": ${x.toFixed(1)}, ${y.toFixed(1)}`)
        }
      }
    }
    return { moved, found }
  })

test('no changing words move when the words they replace are gone', async ({ page }) => {
  const plan = { area: 'Jurong East', day: 'Thu', hour: 19, nudgeAt: thursday + 17 * 60 }
  await start(page, { ...at4pm, plans: [plan] })
  const moved: string[] = []
  const expectWords = async (count: number) => {
    await settle(page)
    const words = await wordsThatMove(page)
    expect(words.found, words.found.join('\n')).toHaveLength(count)
    moved.push(...words.moved)
  }
  const back = async (screen: string) => {
    await page.locator(`${screen} .back`).tap()
    await settle(page)
  }
  // The area, the fee, the advice, the line about fees, 7 hours, the plan's area and line, and the button.
  await expectWords(14)
  await page.locator('.area').tap()
  await expectWords(5)
  await back('.area-screen')
  await page.locator('.add-fee').tap()
  await expectWords(2)
  await back('.fee-screen')
  await page.locator('.opening-screen .main-button').tap()
  // The label, the saving and the promise. The fee runs to its new dollars instead.
  await expectWords(3)
  await back('.plan-screen')
  await page.locator('.see-plans').tap()
  await expectWords(4)
  await page.locator('.change-plan').tap()
  await expectWords(4)
  await back('.change-screen')
  await page.locator('.cancel-plan').tap()
  await expectWords(1)
  await page.locator('.undo-bar button').tap()
  await settle(page)
  await skip(page, 'to 5pm')
  // The time and how long ago the nudge came, over the four of "Your plans".
  await expectWords(2)
  expect(moved).toEqual([])
})
