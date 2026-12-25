import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

/** The colours in docs/design.md, by the names they have in src/styles.css. */
const table = [...readFileSync('docs/design.md', 'utf8').matchAll(/^\| .+ \| (#\w{6}) \| (#\w{6}) \| .+ \| `(--[\w-]+)` \|$/gm)]
const agreed = {
  light: Object.fromEntries(table.map(([, light, , name]) => [name, light.toLowerCase()])),
  dark: Object.fromEntries(table.map(([, , dark, name]) => [name, dark.toLowerCase()])),
}

const used = (page: Page) =>
  page.evaluate((names) => {
    const style = getComputedStyle(document.documentElement)
    const hex = (colour: string) =>
      '#' + colour.match(/\d+/g)!.slice(0, 3).map((part) => Number(part).toString(16).padStart(2, '0')).join('')
    return Object.fromEntries(names.map((name) => [name, hex(style.getPropertyValue(name))]))
  }, Object.keys(agreed.light))

const thursday = 3 * 24 * 60

/** Opens the app on Thursday at 4pm, with a plan for another area. */
async function start(page: Page) {
  await page.goto('/')
  const plan = { area: 'Jurong East', day: 'Thu', hour: 19, nudgeAt: thursday + 17 * 60 }
  const kept = { time: thursday + 16 * 60, area: 'Tampines', plans: [plan], seen: [] }
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', JSON.stringify(kept)), kept)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
}

for (const [setting, colours] of [['light', 'light'], ['no-preference', 'light'], ['dark', 'dark']] as const) {
  test(`with the phone set to ${setting}, the colours are the ${colours} ones in the docs`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: setting })
    await start(page)
    expect(table).toHaveLength(12)
    expect(await used(page)).toEqual(agreed[colours])
    const bars = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLMetaElement>('meta[name=theme-color]')]
        .filter(({ media }) => matchMedia(media).matches)
        .map(({ content }) => content.toLowerCase()),
    )
    expect(bars).toEqual([agreed[colours]['--background']])
  })
}

test('in dark, everything on every screen can be read', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await start(page)
  let checked = 0
  const expectReadable = async () => {
    await settle(page)
    const found = await page.evaluate(() => {
      const channels = (colour: string) => colour.match(/[\d.]+/g)!.map(Number)
      const light = (colour: string) => {
        const [r, g, b] = channels(colour).map((part) =>
          part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4,
        )
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const contrast = (one: string, two: string) => {
        const [low, high] = [light(one), light(two)].sort((a, b) => a - b)
        return (high + 0.05) / (low + 0.05)
      }
      const behind = (element: Element | null): string => {
        const colour = element ? getComputedStyle(element).backgroundColor : 'rgb(255, 255, 255)'
        return element && channels(colour)[3] === 0 ? behind(element.parentElement) : colour
      }
      const shown = (element: Element) =>
        !element.closest('[inert]') && element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      const results: { what: string; contrast: number; least: number }[] = []
      const add = (element: Element, colour: string, on: string, least: number) =>
        results.push({ what: element.outerHTML.slice(0, 120), contrast: contrast(colour, on), least })

      const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (texts.nextNode()) {
        const element = texts.currentNode.parentElement!
        if (!texts.currentNode.textContent!.trim() || !shown(element)) continue
        add(element, getComputedStyle(element).color, behind(element), 4.5)
      }
      for (const icon of document.querySelectorAll('svg:not(.skyline)'))
        if (shown(icon)) add(icon, getComputedStyle(icon).color, behind(icon), 3)
      // The hours that are not picked are pale on purpose.
      for (const bar of document.querySelectorAll('.hour-bar, .usual-bar, :checked + .fee-column .fee-bar, .day-marker'))
        if (shown(bar)) add(bar, getComputedStyle(bar).backgroundColor, behind(bar.parentElement), 3)
      for (const marker of document.querySelectorAll('.fee-marker'))
        if (shown(marker)) add(marker, getComputedStyle(marker).borderTopColor, behind(marker.parentElement), 3)
      for (const name of document.querySelectorAll('.day-names-on-marker .day'))
        if (shown(name)) add(name, getComputedStyle(name).color, behind(document.querySelector('.day-marker')), 4.5)
      return results
    })
    checked += found.length
    expect(found.filter(({ contrast, least }) => contrast < least)).toEqual([])
  }
  const back = async (screen: string) => {
    await page.locator(`${screen} .back`).tap()
    await settle(page)
  }
  await expectReadable()
  for (const [open, screen] of [['.area', '.area-screen'], ['.add-fee', '.fee-screen'], ['.opening-screen .main-button', '.plan-screen']]) {
    await page.locator(open).tap()
    await expectReadable()
    await back(screen)
  }
  await page.locator('.see-plans').tap()
  await expectReadable()
  await page.locator('.cancel-plan').tap()
  await expectReadable()
  await page.locator('.undo-bar button').tap()
  await settle(page)
  await skip(page, 'to 5pm')
  await expectReadable()
  await page.getByRole('button', { name: 'Got it' }).tap()
  await expectReadable()
  expect(checked).toBeGreaterThan(150)
})

test('in dark, no frame of a load or a slide is light', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => {
    const backgrounds = new Set<string>()
    Object.assign(window, { backgrounds })
    const look = () => {
      for (const element of document.querySelectorAll('html, .phone, .screen, .action, .test-clock'))
        backgrounds.add(getComputedStyle(element).backgroundColor)
      requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  await start(page)
  await page.locator('.area').tap()
  await settle(page)
  await page.locator('.area-option').first().tap()
  await settle(page)
  const backgrounds = await page.evaluate(() => [...(window as unknown as { backgrounds: Set<string> }).backgrounds])
  // See-through is the page before its styles, which the browser itself paints dark.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light dark')
  expect(backgrounds.filter((colour) => colour !== 'rgba(0, 0, 0, 0)').sort()).toEqual([
    'rgb(26, 23, 20)',
    'rgb(57, 52, 45)',
  ])
})

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`when the setting changes the colours fade over in step, with motion set to ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion })
    await start(page)
    await page.locator('.opening-screen .main-button').tap()
    await settle(page)
    await page.locator('.plan-screen').getByRole('radio', { name: 'Friday' }).tap()
    await page.locator('.plan-screen').getByRole('radio', { name: '9pm' }).tap()
    await settle(page)
    const words = await page.locator('.plan-screen').innerText()

    // Everything that can be seen or has a fade of its own, which could fall behind.
    await page.evaluate(() => {
      const watched = ['.plan-screen', '.plan-heading', '.day-marker', '.fee-bar', '.fee-bar.expensive', '.plan-screen .hour-name', '.plan-screen .main-button', '.hour-time', '.hour-time.cheapest', '.hour-bar', '.test-clock']
      const frames: { at: number; colours: string[]; places: number[] }[] = []
      Object.assign(window, { frames })
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change', async () => {
        const start = performance.now()
        while (performance.now() - start < 900) {
          const elements = watched.map((name) => document.querySelector(name)!)
          frames.push({
            at: performance.now() - start,
            colours: elements.flatMap((it) => [getComputedStyle(it).color, getComputedStyle(it).backgroundColor]),
            places: elements.flatMap((it) => {
              const { x, y, width, height } = it.getBoundingClientRect()
              return [x, y, width, height]
            }),
          })
          await new Promise(requestAnimationFrame)
        }
        Object.assign(window, { done: true })
      })
    })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion })
    await page.waitForFunction(() => 'done' in window)
    const frames = await page.evaluate(
      () => (window as unknown as { frames: { at: number; colours: string[]; places: number[] }[] }).frames,
    )
    const end = frames.at(-1)!
    end.colours.forEach((colour, index) => {
      if (frames[0].colours[index] === colour) return
      const seen = frames.filter(({ colours }) => colours[index] !== frames[0].colours[index] && colours[index] !== colour)
      expect(seen.length, `${index}`).toBeGreaterThan(2)
      const last = frames.find(({ colours }) => colours[index] === colour)!
      expect(last.at, `${index}`).toBeLessThan(330)
    })
    for (const { places } of frames) expect(places).toEqual(end.places)
    expect(await used(page)).toEqual(agreed.dark)
    expect(await page.locator('.plan-screen').innerText()).toBe(words)
    await expect(page.locator('.plan-screen').getByRole('radio', { checked: true })).toHaveCount(2)
  })
}
