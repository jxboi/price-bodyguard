import { expect, test, type Page } from '@playwright/test'
import { areas, type Area } from '../src/areas'
import { days as dayKeys, feeRange, formatRange } from '../src/fees'
import { mealHours } from '../src/plan'

const plan = (page: Page) => page.locator('.plan-screen')
const saving = (page: Page) => plan(page).locator('.saving')
const pick = (page: Page, name: string) => plan(page).getByRole('radio', { name, exact: true }).tap()

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const times = ['5pm', '6pm', '7pm', '8pm', '9pm', '10pm']

// What each time saves compared with 5pm, worked out by hand from docs/first-slice.md. Under $3 is not worth it.
const savings: Record<string, (number | undefined)[]> = {
  Monday: [undefined, 4, 7, 3, undefined, undefined],
  Tuesday: [undefined, 4, 6, 3, undefined, undefined],
  Wednesday: [undefined, 5, 8, 4, undefined, undefined],
  Thursday: [undefined, 6, 9, 5, undefined, undefined],
  Friday: [undefined, 7, 11, 8, undefined, undefined],
  Saturday: [undefined, 8, 12, 7, undefined, undefined],
  Sunday: [undefined, 7, 9, 5, undefined, undefined],
}

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function openPlan(page: Page, area: Area = 'Tampines') {
  await page.goto('/')
  const kept = { time: 3 * 24 * 60 + 16 * 60, area, plans: [], seen: [] }
  await page.evaluate((kept) => localStorage.setItem('price-bodyguard', JSON.stringify(kept)), kept)
  await page.reload()
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.opening-screen .main-button').tap()
  await settle(page)
}

/** Sets the plan on the plan screen and opens it again to change it. */
async function openChange(page: Page) {
  await plan(page).locator('.main-button').tap()
  await settle(page)
  await page.locator('.see-plans').tap()
  await settle(page)
  await page.locator('.change-plan').tap()
  await settle(page)
}

/** Where every part of a plan screen is, from top to bottom, and whether it scrolls. */
const layout = (page: Page, screen = '.plan-screen') =>
  page.locator(screen).evaluate((screen) => {
    const parts = ['.plan-heading', '.day-picker', '.hour-picker', '.plan-fee-label', '.plan-fee-range', '.saving', '.promise', '.main-button']
    const top = screen.getBoundingClientRect().top
    return {
      places: parts.map((part) => {
        const box = screen.querySelector(part)!.getBoundingClientRect()
        return [Math.round(box.top - top), Math.round(box.bottom - top)]
      }),
      overflow: screen.scrollHeight - screen.clientHeight,
    }
  })

test('the price is under the bars and the saving under the price, and nothing overlaps', async ({ page }) => {
  await openPlan(page)
  const { places, overflow } = await layout(page)
  expect(overflow).toBe(0)
  for (let index = 1; index < places.length; index++) {
    expect(places[index][0], `part ${index}`).toBeGreaterThanOrEqual(places[index - 1][1])
  }
  await expect(plan(page).locator('.plan-fee')).toHaveText('Usual fee, Thursday 7pm $11 to $17')
  await expect(saving(page)).toHaveText('Order before 6pm and save around $9.')
})

test('the saving follows every day and time on one line, and goes when waiting is fine, with nothing moving', async ({ page }) => {
  await openPlan(page)
  const right = page.viewportSize()!.width - 24
  const before = await layout(page)
  for (const day of days) {
    await pick(page, day)
    for (const [index, time] of times.entries()) {
      await pick(page, time)
      const amount = savings[day][index]
      await expect(saving(page)).toHaveText(amount ? `Order before 6pm and save around $${amount}.` : '')
      expect(await layout(page), `${day} ${time}`).toEqual(before)
      if (!amount) continue
      const words = await saving(page).locator('.cross-fade > :not(.leaving)').evaluate((words) => {
        const range = document.createRange()
        range.selectNodeContents(words)
        const { left, right, height } = range.getBoundingClientRect()
        return { left, right, height }
      })
      expect(words.left).toBeCloseTo(24, 0)
      expect(words.right).toBeLessThanOrEqual(right)
      expect(words.height).toBeLessThan(27)
    }
  }
})

test('it says when the fee climbs later, and no area offers another time or picking it up', async ({ page }) => {
  for (const area of areas) {
    await openPlan(page, area)
    for (const time of ['6pm', '9pm', '8pm']) {
      await pick(page, time)
      await expect(plan(page)).not.toContainText(/Or eat|pick it up/)
    }
    if (area === 'Punggol') {
      await expect(saving(page)).toHaveText('Order before 7pm and save around $6.')
      await pick(page, 'Friday')
      await expect(saving(page)).toHaveText('Order before 6pm and save around $8.')
    } else await expect(saving(page)).toContainText('Order before 6pm')
  }
})

for (const [colorScheme, teal, text, grey] of [
  ['light', 'rgb(14, 110, 110)', 'rgb(27, 42, 58)', 'rgb(87, 96, 106)'],
  ['dark', 'rgb(79, 176, 168)', 'rgb(243, 237, 226)', 'rgb(172, 165, 154)'],
] as const) {
  test(`only the amount is teal, and the promise is grey, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await openPlan(page)
    await expect(saving(page)).toHaveCSS('color', text)
    await expect(saving(page).locator('strong')).toHaveText('$9')
    await expect(saving(page).locator('strong')).toHaveCSS('color', teal)
    await expect(plan(page).locator('.plan-fee-range')).toHaveCSS('color', text)
    await expect(plan(page).locator('.promise')).toHaveCSS('color', grey)
  })
}

/** Picks a time and records the price and the line under it on every frame, until they stop. */
const record = (page: Page, time: string) =>
  plan(page)
    .getByRole('radio', { name: time, exact: true })
    .evaluate(async (input: HTMLInputElement) => {
      const screen = input.closest('.screen')!
      const price = screen.querySelector('.plan-fee-range')!
      const line = screen.querySelector('.saving .cross-fade > *')!
      const frames: { price: string; left: number; top: number; line: number }[] = []
      input.click()
      const start = performance.now()
      while (performance.now() - start < 500) {
        const range = document.createRange()
        range.selectNodeContents(price)
        const { left, top } = range.getBoundingClientRect()
        frames.push({ price: price.textContent!, left, top, line: line.isConnected ? Number(getComputedStyle(line).opacity) : 0 })
        await new Promise(requestAnimationFrame)
      }
      return frames
    })

test('the price glides to its new dollars in place, and the line fades', async ({ page }) => {
  await openPlan(page)
  const frames = await record(page, '10pm')
  expect(frames[0].price).toBe('$11 to $17')
  expect(frames.at(-1)!.price).toBe('$4 to $6')
  const highs = frames.map(({ price }) => Number(price.match(/to \$(\d+)/)![1]))
  expect(new Set(highs).size).toBeGreaterThan(4)
  for (let index = 1; index < highs.length; index++) expect(highs[index]).toBeLessThanOrEqual(highs[index - 1])
  for (const { left, top } of frames) {
    expect(Math.abs(left - frames[0].left)).toBeLessThan(0.5)
    expect(Math.abs(top - frames[0].top)).toBeLessThan(0.5)
  }
  expect(frames.filter(({ line }) => line > 0.05 && line < 0.95).length).toBeGreaterThan(2)
  expect(frames.at(-1)!.line).toBe(0)
})

/** How much of the space before "to" is always left while the price runs. */
const leastSpace = 0.6

/**
 * Clicks the days and times given, a moment apart, and records where "to" and the second
 * fee are on every frame, and how far the first fee is from "to".
 */
const recordPlaces = (page: Page, screen: string, picks: string[]) =>
  page.locator(screen).evaluate(async (screen, picks) => {
    const price = screen.querySelector('.plan-fee-range')!
    const places = () => {
      const texts = document.createTreeWalker(price, NodeFilter.SHOW_TEXT)
      const letters: DOMRect[] = []
      let words = ''
      while (texts.nextNode()) {
        const text = texts.currentNode as Text
        for (let index = 0; index < text.length; index++) {
          const range = document.createRange()
          range.setStart(text, index)
          range.setEnd(text, index + 1)
          letters.push(range.getBoundingClientRect())
          words += text.data[index]
        }
      }
      const to = letters[words.indexOf('to')].left
      return { to, second: letters[words.lastIndexOf('$')].left, gap: to - letters[words.indexOf(' ') - 1].right }
    }
    const frames = [places()]
    const start = performance.now()
    let picked = 0
    while (performance.now() - start < 600) {
      if (picked < picks.length && performance.now() - start >= picked * 100) {
        const name = picks[picked++]
        const input = [...screen.querySelectorAll<HTMLInputElement>('input')].find(
          (input) => input.ariaLabel === name || input.closest('label')?.textContent === name,
        )
        input!.click()
      }
      await new Promise(requestAnimationFrame)
      frames.push(places())
    }
    return frames
  }, picks)

for (const screen of ['.plan-screen', '.change-screen']) {
  test(`"to" and the second fee slide straight to their new place, on ${screen}`, async ({ page }) => {
    await openPlan(page)
    if (screen === '.change-screen') await openChange(page)
    // Between them they pass $10, the widest, and lose or gain a digit.
    for (const name of ['10pm', '7pm', '6pm', '7pm', 'Saturday', '5pm', '7pm', 'Thursday']) {
      const frames = await recordPlaces(page, screen, [name])
      for (const part of ['to', 'second'] as const) {
        const places = frames.map((frame) => frame[part])
        const way = Math.sign(places.at(-1)! - places[0])
        for (let index = 1; index < places.length; index++) {
          expect((places[index] - places[index - 1]) * way, `${part}, to ${name}, frame ${index}`).toBeGreaterThan(-0.1)
        }
        const distance = Math.abs(places.at(-1)! - places[0])
        const between = places.filter((place) => Math.abs(place - places[0]) > 0.1 && Math.abs(place - places.at(-1)!) > 0.1)
        if (distance > 3) expect(between.length, `${part}, to ${name}`).toBeGreaterThan(2)
      }
      // The first fee never comes near "to".
      const least = Math.min(frames[0].gap, frames.at(-1)!.gap) * leastSpace
      for (const { gap } of frames) expect(gap, `to ${name}`).toBeGreaterThan(least)
    }
  })

  test(`they carry on from where they are when another time is picked halfway, on ${screen}`, async ({ page }) => {
    await openPlan(page)
    if (screen === '.change-screen') await openChange(page)
    const rest = async (name: string) => (await recordPlaces(page, screen, [name])).at(-1)!
    const at = { '10pm': await rest('10pm'), '6pm': await rest('6pm'), '7pm': await rest('7pm') }
    const frames = await recordPlaces(page, screen, ['10pm', '6pm'])
    for (const part of ['to', 'second'] as const) {
      const stops = [at['7pm'][part], at['10pm'][part], at['6pm'][part]]
      const places = frames.map((frame) => frame[part])
      expect(places.at(-1)).toBeCloseTo(at['6pm'][part], 1)
      for (const place of places) {
        expect(place).toBeGreaterThan(Math.min(...stops) - 0.1)
        expect(place).toBeLessThan(Math.max(...stops) + 0.1)
      }
      // One turn at most: towards 10pm, then towards 6pm.
      const ways = places.slice(1).map((place, index) => place - places[index]).filter((move) => Math.abs(move) > 0.1).map(Math.sign)
      expect(ways.filter((way, index) => index > 0 && way !== ways[index - 1]).length).toBeLessThanOrEqual(1)
    }
    const least = Math.min(...Object.values(at).map(({ gap }) => gap)) * leastSpace
    for (const { gap } of frames) expect(gap).toBeGreaterThan(least)
  })
}

/** Every two different prices that one tap can swap, once each, with the taps that get there. */
function priceChanges(area: Area, done: Set<string>) {
  const changes: { from: number[]; to: number[]; name: string }[] = []
  const price = ([day, time]: number[]) => formatRange(feeRange(area, dayKeys[day], mealHours[time]))
  const choices = dayKeys.flatMap((_, day) => mealHours.map((_, time) => [day, time]))
  for (const from of choices) {
    for (const to of choices) {
      const name = `${price(from)}, then ${price(to)}`
      const oneTap = (from[0] === to[0]) !== (from[1] === to[1])
      if (!oneTap || price(from) === price(to) || done.has(name)) continue
      done.add(name)
      changes.push({ from, to, name })
    }
  }
  return changes
}

test('from any price to any other, every digit keeps its shape, nothing touches and no fee waits and jumps', async ({ page }) => {
  test.setTimeout(90_000)
  // The page's frames are stepped by hand, so that none is missed and nobody waits.
  await page.addInitScript(() => {
    let now = 0
    let waiting: FrameRequestCallback[] = []
    const passFrame = (time: number) => {
      now += time
      const callbacks = waiting
      waiting = []
      for (const callback of callbacks) callback(now)
    }
    const hold = () => {
      now = performance.now()
      performance.now = () => now
      window.requestAnimationFrame = (callback) => waiting.push(callback)
    }
    Object.assign(window, { hold, passFrame })
  })
  const done = new Set<string>()
  for (const area of areas) {
    await openPlan(page, area)
    const problems = await plan(page).evaluate(async (screen, { changes, leastSpace }) => {
      const { hold, passFrame } = window as unknown as { hold: () => void; passFrame: (time: number) => void }
      hold()
      const price = screen.querySelector<HTMLElement>('.plan-fee-range')!
      const days = screen.querySelectorAll<HTMLInputElement>('.day-picker input')
      const times = screen.querySelectorAll<HTMLInputElement>('.hour-option input')
      const rendered = async () => {
        for (let turn = 0; turn < 2; turn++) {
          await new Promise((done) => {
            const { port1, port2 } = new MessageChannel()
            port1.onmessage = done
            port2.postMessage(0)
          })
        }
      }
      const pick = async ([day, time]: number[]) => {
        days[day].click()
        times[time].click()
        await rendered()
      }
      /** Where some of the words in the price are drawn. */
      const box = (words: Node, from: number, to: number) => {
        const range = document.createRange()
        range.setStart(words, from)
        range.setEnd(words, to)
        return range.getBoundingClientRect()
      }
      // How wide words are when nothing is done to them.
      const widths = new Map<string, number>()
      const plain = document.createElement('span')
      const plainWidth = (words: string) => {
        if (!widths.has(words)) {
          plain.textContent = words
          price.append(plain)
          widths.set(words, plain.getBoundingClientRect().width)
          plain.remove()
        }
        return widths.get(words)!
      }
      const look = () => {
        const texts = document.createTreeWalker(price, NodeFilter.SHOW_TEXT)
        const first = texts.nextNode()!
        const rest = texts.nextNode()!
        const words = rest.textContent!
        const fee = box(first, 0, first.textContent!.length)
        const second = words.indexOf('$')
        const to = box(rest, words.indexOf('to'), second - 1)
        const secondFee = box(rest, second, words.length)
        return {
          dollars: Number(first.textContent!.slice(1)),
          left: fee.left,
          sign: box(first, 0, 1).width,
          squeezed: Math.max(
            Math.abs(fee.width - plainWidth(first.textContent!)),
            Math.abs(to.width - plainWidth('to')),
            Math.abs(secondFee.width - plainWidth(words.slice(second))),
          ),
          gap: to.left - fee.right,
          to: to.left,
          second: secondFee.left,
        }
      }
      const problems: string[] = []
      for (const { from, to, name } of changes) {
        await pick(from)
        for (let frame = 0; frame < 2; frame++) {
          passFrame(300)
          await rendered()
        }
        const frames = [look()]
        await pick(to)
        for (let frame = 0; frame < 20; frame++) {
          passFrame(16)
          await rendered()
          frames.push(look())
        }
        if (`${price.textContent}` !== name.split(', then ')[1]) problems.push(`${name}: ends on ${price.textContent}`)
        const [start, end] = [frames[0], frames.at(-1)!]
        for (const [index, now] of frames.entries()) {
          const at = `${name}, frame ${index}`
          if (Math.abs(now.left - start.left) > 0.1 || Math.abs(now.sign - start.sign) > 0.1) problems.push(`${at}: the first $ changes`)
          if (now.squeezed > 0.1) problems.push(`${at}: out of shape by ${now.squeezed}`)
          if (now.gap < Math.min(start.gap, end.gap) * leastSpace) problems.push(`${at}: only ${now.gap} before "to"`)
          // Where the first fee would be with room for every dollar. "$11" is narrow, so it can stay a few frames longer.
          const progress = Math.min((index * 16) / 250, 1)
          const ideal = start.dollars + (end.dollars - start.dollars) * (1 - (1 - progress) ** 2)
          if (Math.abs(now.dollars - ideal) >= 3) problems.push(`${at}: shows $${now.dollars} at ${ideal}`)
          const dollars = index === 0 ? 0 : (now.dollars - frames[index - 1].dollars) * Math.sign(end.dollars - start.dollars)
          if (dollars < 0 || dollars > 2) problems.push(`${at}: a step of $${dollars}`)
          // It has arrived before the bars stop, so that nothing changes last of all.
          if (progress > 0.9 && now.dollars !== end.dollars) problems.push(`${at}: still $${now.dollars}`)
          for (const part of ['to', 'second'] as const) {
            const step = index === 0 ? 0 : (now[part] - frames[index - 1][part]) * Math.sign(end[part] - start[part])
            if (step < -0.1 || step > Math.abs(end[part] - start[part]) / 4 + 0.1) problems.push(`${at}: ${part} hops ${step}`)
          }
        }
      }
      return problems
    }, { changes: priceChanges(area, done), leastSpace })
    expect(problems.slice(0, 20), area).toEqual([])
  }
  expect(done.size).toBeGreaterThan(200)
})

test('with less motion the price fades instead of running through the dollars', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openPlan(page)
  await pick(page, '10pm')
  // While they swap, the old and the new price are both there.
  const seen = new Set((await record(page, '7pm')).map(({ price }) => price))
  for (const price of seen) expect(price.replace('$4 to $6', '').replace('$11 to $17', '')).toBe('')
  await expect(plan(page).locator('.plan-fee-range')).toHaveText('$11 to $17')
})

test('picking another time halfway still ends on the right price', async ({ page }) => {
  await openPlan(page)
  await plan(page).evaluate(async (screen) => {
    const times = screen.querySelectorAll<HTMLInputElement>('.hour-option input')
    for (const index of [5, 1, 4, 3]) {
      times[index].click()
      await new Promise((done) => setTimeout(done, 80))
    }
  })
  await expect(plan(page).locator('.plan-fee')).toHaveText('Usual fee, Thursday 8pm $8 to $12')
  await expect(saving(page)).toHaveText('Order before 6pm and save around $5.')
})

test('changing a plan uses the same layout', async ({ page }) => {
  await openPlan(page)
  const before = await layout(page)
  await openChange(page)
  expect(await layout(page, '.change-screen')).toEqual(before)
  await expect(page.locator('.change-screen .saving')).toHaveText('Order before 6pm and save around $9.')
})

test('from 5pm on, the price says whether it is for tonight or next week', async ({ page }) => {
  await openPlan(page)
  await page.getByRole('button', { name: 'Skip to 5pm' }).tap()
  const label = plan(page).locator('.plan-fee-label')
  await expect(label).toHaveText('Usual fee, next Thursday 7pm')
  await expect(plan(page).locator('.promise')).toHaveText("I'll nudge you at 5pm next Thursday.")
  await expect(saving(page)).toHaveText('Order before 6pm and save around $9.')
  await pick(page, '9pm')
  await expect(label).toHaveText('Usual fee, tonight 9pm')
  await pick(page, 'Friday')
  await expect(label).toHaveText('Usual fee, Friday 9pm')
})
