import { expect, test, type Locator, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const plan = (page: Page) => page.locator('.plan-screen')
const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const focused = (page: Page) => page.locator(':focus')

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

const press = async (page: Page, ...keys: string[]) => {
  for (const key of keys) await page.keyboard.press(key)
  await settle(page)
}

/** Picks the day and time, then skips to the nudge, all by keyboard. */
async function openNudge(page: Page) {
  await opening(page).locator('.main-button').focus()
  await press(page, 'Enter')
  await plan(page).locator('.main-button').focus()
  await press(page, 'Enter')
  await page.getByRole('button', { name: 'Skip to 5pm' }).focus()
  await press(page, 'Enter')
  await expect(lockScreen(page)).toBeVisible()
}

/** How many pixels of a part of the page change when it stops showing its focus ring. */
async function ringPixels(page: Page, area: Locator) {
  await settle(page)
  const withRing = (await area.screenshot()).toString('base64')
  await focused(page).evaluate((control: HTMLElement) => control.blur())
  await settle(page)
  const without = (await area.screenshot()).toString('base64')
  return page.evaluate(
    async (pictures) => {
      const [one, two] = await Promise.all(
        pictures.map(async (picture) => {
          const image = new Image()
          image.src = `data:image/png;base64,${picture}`
          await image.decode()
          const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')!
          canvas.drawImage(image, 0, 0)
          return canvas.getImageData(0, 0, image.width, image.height).data
        }),
      )
      let changed = 0
      for (let index = 0; index < one.length; index += 4) if (Math.abs(one[index] - two[index]) > 60) changed++
      return changed
    },
    [withRing, without],
  )
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('a whole evening works by keyboard alone', async ({ page }) => {
  await press(page, 'Tab')
  await expect(opening(page).getByRole('button', { name: 'Tampines. Change area' })).toBeFocused()
  await press(page, 'Tab')
  await expect(opening(page).getByRole('radio', { name: 'Thursday' })).toBeFocused()
  await press(page, 'ArrowRight')
  await expect(opening(page).getByRole('radio', { name: 'Friday' })).toBeChecked()
  await press(page, 'Tab')
  await expect(opening(page).getByRole('button', { name: 'Seeing a different fee?' })).toBeFocused()
  await press(page, 'Tab', 'Enter')

  await expect(page.getByRole('heading', { name: 'When are you ordering?' })).toBeFocused()
  await press(page, 'Tab')
  await expect(plan(page).getByRole('radio', { name: 'Thursday' })).toBeFocused()
  await press(page, 'Tab', 'ArrowRight')
  await expect(plan(page).getByRole('radio', { name: '8pm' })).toBeChecked()
  // 8pm is expensive, so the offer of a cheaper time comes before the button.
  await press(page, 'Tab', 'Tab', 'Enter')
  await expect(page.getByText("Thursday 8pm. I'll nudge you at 5pm.")).toBeVisible()

  await press(page, 'Tab', 'Tab', 'Enter')
  await expect(lockScreen(page)).toBeVisible()
  await press(page, 'Shift+Tab', 'Shift+Tab', 'Shift+Tab')
  await expect(page.getByRole('button', { name: 'Remind in 15 min' })).toBeFocused()
  await press(page, 'Tab')
  await expect(page.getByRole('button', { name: 'Got it' })).toBeFocused()
  await press(page, 'Enter')
  await expect(page.getByText('Nice. Enjoy your dinner.')).toBeVisible()
  await expect(opening(page).locator('.main-button')).toBeFocused({ timeout: 6000 })
})

test('every control shows when it has the focus', async ({ page }) => {
  const app = page.locator('.phone')
  const expectRing = async (control: Locator) => {
    // A key press first, so the browser treats the focus as the keyboard's.
    await press(page, 'Shift')
    await control.focus()
    expect(await ringPixels(page, app), await control.evaluate((e) => e.outerHTML)).toBeGreaterThan(150)
  }
  await expectRing(opening(page).getByRole('radio', { checked: true }))
  await expectRing(opening(page).locator('.main-button'))
  await opening(page).locator('.main-button').focus()
  await press(page, 'Enter')
  await expectRing(plan(page).getByRole('button', { name: 'Back' }))
  await expectRing(plan(page).locator('.day-picker').getByRole('radio', { checked: true }))
  await expectRing(plan(page).locator('.hour-picker').getByRole('radio', { checked: true }))
  await expectRing(plan(page).getByRole('button', { name: 'Or eat at 9pm' }))
  await expectRing(plan(page).getByRole('button', { name: 'Nudge me' }))
  await press(page, 'Shift')
  await plan(page).getByRole('button', { name: 'Back' }).focus()
  await press(page, 'Enter')
  await openNudge(page)
  await expectRing(page.getByRole('button', { name: 'Remind in 15 min' }))
  await expectRing(page.getByRole('button', { name: 'Got it' }))
})

test("the focus ring never touches a neighbouring day's name", async ({ page }) => {
  await opening(page).getByRole('radio', { name: 'Thursday' }).focus()
  for (let picks = 0; picks < 7; picks++) {
    await press(page, 'ArrowRight')
    const gaps = await opening(page).evaluate((screen) => {
      const marker = screen.querySelector('.day-marker')!
      const { outlineStyle, outlineOffset, outlineWidth } = getComputedStyle(marker)
      const reach = Math.max(0, parseFloat(outlineOffset) + parseFloat(outlineWidth))
      const { left, right } = marker.getBoundingClientRect()
      return {
        outlineStyle,
        nearest: Math.min(
          ...[...screen.querySelectorAll('label.day:not(:has(:checked)) > span')].map((name) => {
            const box = name.getBoundingClientRect()
            return Math.max(left - reach - box.right, box.left - right - reach)
          }),
        ),
      }
    })
    expect(gaps.outlineStyle).toBe('solid')
    expect(gaps.nearest).toBeGreaterThan(3)
  }
})

test('every control has a name and is at least 44 px high', async ({ page }) => {
  const seen: string[] = []
  const checkControls = async () => {
    await settle(page)
    for (const control of await page.locator('button:visible, input:visible').all()) {
      if (await control.evaluate((element) => element.closest('[inert]') !== null)) continue
      await expect(control).toHaveAccessibleName(/\w/)
      const { width, height } = (await control.boundingBox())!
      const name = await control.evaluate((element) => element.outerHTML)
      expect(Math.round(height * 10) / 10, name).toBeGreaterThanOrEqual(44)
      // The least that WCAG asks for. Seven days share the width of a small phone.
      expect(width, name).toBeGreaterThanOrEqual(24)
      seen.push(name)
    }
  }
  await checkControls()
  await page.locator('.area').tap()
  await checkControls()
  await page.locator('.area-screen').getByRole('button', { name: 'Back' }).tap()
  await settle(page)
  await page.locator('.add-fee').tap()
  await checkControls()
  await page.locator('.fee-screen').getByRole('button', { name: 'Back' }).tap()
  await settle(page)
  await opening(page).locator('.main-button').tap()
  await checkControls()
  await plan(page).getByRole('button', { name: 'Back' }).tap()
  await openNudge(page)
  await checkControls()
  // The area, the line about the fee, 7 days and a button, then back and 5 areas, then back, 2 steps, a slider and a button, then back, 7 days, 6 hours, a cheaper time and a button, then 2 answers, and the test control's 3 each time.
  expect(seen).toHaveLength(10 + 6 + 5 + 16 + 2 + 3 * 5)
})

test('the selected day and time are announced', async ({ page }) => {
  await opening(page).getByRole('radio', { name: 'Saturday' }).tap()
  await expect(opening(page).getByRole('group', { name: 'Day' })).toMatchAriaSnapshot(`
    - group "Day":
      - radio "Saturday" [checked]
  `)
  await opening(page).locator('.main-button').tap()
  await plan(page).getByRole('radio', { name: 'Friday' }).tap()
  await plan(page).getByRole('radio', { name: '9pm' }).tap()
  await expect(plan(page).getByRole('group', { name: 'Day' }).getByRole('radio', { checked: true })).toHaveAccessibleName('Friday')
  await expect(plan(page).getByRole('group', { name: 'Time' }).getByRole('radio', { checked: true })).toHaveAccessibleName('9pm')
})

test('with less motion, nothing but fades and colours ever animates', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await page.evaluate(() => {
    const animated = new Set<string>()
    document.addEventListener('transitionrun', (event) => animated.add(event.propertyName))
    Object.assign(window, { animated })
  })
  await opening(page).getByRole('radio', { name: 'Saturday' }).tap()
  await settle(page)
  await opening(page).locator('.main-button').tap()
  await settle(page)
  await plan(page).getByRole('radio', { name: 'Friday' }).tap()
  await settle(page)
  await plan(page).getByRole('radio', { name: 'Thursday' }).tap()
  await plan(page).getByRole('radio', { name: '9pm' }).tap()
  await settle(page)
  await plan(page).getByRole('radio', { name: '7pm' }).tap()
  await plan(page).getByRole('button', { name: 'Nudge me' }).tap()
  await settle(page)
  await page.getByRole('button', { name: 'Skip to 5pm' }).tap()
  await settle(page)
  await page.getByRole('button', { name: 'Remind in 15 min' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await page.getByRole('button', { name: 'Skip 15 min' }).tap()
  await settle(page)
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
  await settle(page)

  const animated = await page.evaluate(() => [...(window as unknown as { animated: Set<string> }).animated])
  expect(animated).toContain('opacity')
  const still = ['opacity', 'visibility', 'color', 'background-color']
  expect(animated.filter((property) => !still.includes(property))).toEqual([])
})
