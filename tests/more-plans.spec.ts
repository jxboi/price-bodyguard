import { expect, test, type Page } from '@playwright/test'

const opening = (page: Page) => page.locator('.opening-screen')
const plans = (page: Page) => page.locator('.plans-screen')
const line = (page: Page) => page.getByRole('button', { name: 'See your plans' })
const actionLabel = (page: Page) => page.locator('.action-label')
const titles = (page: Page) => page.locator('.plan-title')
const change = (page: Page, plan: string) => page.getByRole('button', { name: `Change ${plan}`, exact: true })
const cancel = (page: Page, plan: string) => page.getByRole('button', { name: `Cancel ${plan}`, exact: true })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true })
const notice = (page: Page) => page.locator('.undo-bar p')
const lockScreen = (page: Page) => page.getByRole('region', { name: 'Lock screen' })
const message = (page: Page) => page.locator('.nudge-message')
const skip = (page: Page, to: string) => page.getByRole('button', { name: `Skip ${to}`, exact: true }).tap()

/** Waits until nothing on the page is moving or fading. */
const settle = (page: Page) =>
  page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))

async function pick(page: Page, screen: string, choices: string[]) {
  await settle(page)
  for (const name of choices) await page.locator(screen).getByRole('radio', { name, exact: true }).tap()
}

async function setPlan(page: Page, ...choices: string[]) {
  await opening(page).locator('.main-button').tap()
  await pick(page, '.plan-screen', choices)
  await page.getByRole('button', { name: 'Nudge me', exact: true }).tap()
  await settle(page)
}

async function openPlans(page: Page) {
  await line(page).tap()
  await settle(page)
}

async function changePlan(page: Page, plan: string, ...choices: string[]) {
  await change(page, plan).tap()
  await pick(page, '.change-screen', choices)
  await page.getByRole('button', { name: 'Change plan', exact: true }).tap()
  await settle(page)
}

/** Skips from the hour given to 5pm the next day, checking that nothing comes on the way. */
async function skipQuietlyToNextDay(page: Page, day: string, from = 5) {
  for (let hour = from + 1; hour <= 10; hour++) {
    await skip(page, `to ${hour}pm`)
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, `to ${day} 4pm`)
  await expect(lockScreen(page)).toBeHidden()
  await skip(page, 'to 5pm')
}

async function answer(page: Page, button: string) {
  await page.getByRole('button', { name: button }).tap()
  await expect(lockScreen(page)).toBeHidden({ timeout: 6000 })
}

const week = ['Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday']

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => document.fonts.ready)
})

test('two plans are both kept, soonest first, whichever was set first', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday', '8pm')
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Friday 8pm'])

  await page.getByRole('button', { name: 'Start over' }).tap()
  await setPlan(page, 'Sunday')
  await setPlan(page, 'Friday')
  await setPlan(page, 'Thursday')
  await page.reload()
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Friday 7pm', 'Sunday 7pm'])
})

test('each plan brings its own nudge, and answering one leaves the other', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday', '8pm')
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('ordering at 7 tonight, right?')
  await answer(page, 'Got it')
  await expect(actionLabel(page)).toHaveText("Friday 8pm. I'll nudge you at 5pm.")
  await skipQuietlyToNextDay(page, 'Fri')
  await expect(message(page)).toContainText('ordering at 8 tonight, right?')
  await expect(message(page)).toContainText('save around $8.')
  await answer(page, 'Got it')
  await skipQuietlyToNextDay(page, 'Sat')
  await expect(lockScreen(page)).toBeHidden()
})

test('a reminder for one plan, and a nudge nobody answers, leave the others', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday', '8pm')
  await setPlan(page, 'Saturday', '6pm')
  await skip(page, 'to 5pm')
  await answer(page, 'Remind in 15 min')
  await expect(actionLabel(page)).toHaveText("I'll nudge you again at 5:15pm.")
  await skip(page, '15 min')
  await expect(message(page)).toContainText('Me again.')
  await answer(page, 'Got it')
  await skipQuietlyToNextDay(page, 'Fri')
  await expect(message(page)).toContainText('ordering at 8 tonight, right?')
  await skipQuietlyToNextDay(page, 'Sat')
  await expect(message(page)).toContainText('ordering at 6 tonight, right?')
})

test('the opening line shows the plan just set, then the next nudge once the app is opened again', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday', '8pm')
  await expect(actionLabel(page)).toHaveText("Friday 8pm. I'll nudge you at 5pm.")
  await page.reload()
  await expect(actionLabel(page)).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")

  await setPlan(page, 'Saturday')
  await expect(actionLabel(page)).toHaveText("Saturday 7pm. I'll nudge you at 5pm.")
  await skip(page, '15 min')
  await expect(actionLabel(page)).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
})

test('leaving the app without closing it counts as opening it again', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(actionLabel(page)).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
})

test('another time for the same evening changes its plan, and it nudges once', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday')
  await setPlan(page, 'Thursday', '10pm')
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Thursday 10pm', 'Friday 7pm'])
  for (const to of ['to 5pm', 'to 6pm', 'to 7pm', 'to 8pm', 'to 9pm']) {
    await skip(page, to)
    await expect(lockScreen(page)).toBeHidden()
  }
  await skip(page, 'to 10pm')
  await expect(message(page)).toContainText('ordering at 10 tonight, right?')
})

test('the same weekday next week is another evening', async ({ page }) => {
  await setPlan(page, 'Thursday', '10pm')
  await skip(page, 'to 5pm')
  await setPlan(page, 'Thursday', '7pm')
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Tonight 10pm', 'Next Thursday 7pm'])
})

test('changing one plan leaves the others, and moves it to its place', async ({ page }) => {
  for (const day of ['Thursday', 'Friday', 'Sunday']) await setPlan(page, day)
  await openPlans(page)
  await changePlan(page, 'Friday 7pm', 'Saturday', '8pm')
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Saturday 8pm', 'Sunday 7pm'])
  await expect(change(page, 'Saturday 8pm')).toBeFocused()
  await changePlan(page, 'Thursday 7pm', 'Monday')
  await expect(titles(page)).toHaveText(['Saturday 8pm', 'Sunday 7pm', 'Monday 7pm'])
  await expect(change(page, 'Monday 7pm')).toBeFocused()

  // Moved to an evening that has a plan, it takes that one's place.
  await changePlan(page, 'Monday 7pm', 'Sunday', '6pm')
  await expect(titles(page)).toHaveText(['Saturday 8pm', 'Sunday 6pm'])
  await expect(undo(page)).toBeFocused()
  await page.reload()
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Saturday 8pm', 'Sunday 6pm'])
})

test('a plan that makes way for a moved one can be brought back', async ({ page }) => {
  for (const day of ['Thursday', 'Friday', 'Wednesday']) await setPlan(page, day)
  await openPlans(page)
  // Nothing makes way here, so there is nothing to undo.
  await changePlan(page, 'Friday 7pm', '8pm')
  await expect(undo(page)).toBeHidden()

  // The longest day name there is.
  await changePlan(page, 'Friday 8pm', 'Wednesday', '10pm')
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Wednesday 10pm'])
  await expect(notice(page)).toHaveText('Wednesday 7pm replaced.')
  const words = (await notice(page).boundingBox())!
  expect(words.height).toBeLessThan(26)
  expect(words.x + words.width).toBeLessThan((await undo(page).boundingBox())!.x - 8)

  await undo(page).tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Friday 8pm', 'Wednesday 7pm'])
  await expect(change(page, 'Friday 8pm')).toBeFocused()
  await expect(undo(page)).toBeHidden()
  await page.reload()
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Friday 8pm', 'Wednesday 7pm'])
})

test('a reminder that makes way for a moved plan can be brought back', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday')
  await skip(page, 'to 5pm')
  await answer(page, 'Remind in 15 min')
  await openPlans(page)
  await changePlan(page, 'Friday 7pm', 'Thursday', '10pm')
  await expect(titles(page)).toHaveText(['Tonight 10pm'])
  await expect(notice(page)).toHaveText('Tonight 7pm replaced.')
  await undo(page).tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Tonight 7pm', 'Friday 7pm'])
  await skip(page, '15 min')
  await expect(message(page)).toContainText('Me again.')
})

test('cancelling the plan just moved as well, Undo brings back both as they were', async ({ page }) => {
  for (const day of ['Friday', 'Sunday']) await setPlan(page, day)
  await openPlans(page)
  await changePlan(page, 'Friday 7pm', 'Sunday', '6pm')
  await cancel(page, 'Sunday 6pm').tap()
  await settle(page)
  await expect(notice(page)).toHaveText('2 plans cancelled.')
  await undo(page).tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Friday 7pm', 'Sunday 7pm'])
  await expect(change(page, 'Friday 7pm')).toBeFocused()
})

test('a nudge for one plan does not end the change of another', async ({ page }) => {
  await setPlan(page)
  await setPlan(page, 'Friday')
  await openPlans(page)
  await change(page, 'Friday 7pm').tap()
  await pick(page, '.change-screen', ['8pm'])
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('ordering at 7 tonight, right?')
  await answer(page, 'Got it')
  await page.getByRole('button', { name: 'Change plan', exact: true }).tap()
  await expect(titles(page)).toHaveText(['Friday 8pm'])
})

test('cancelling one leaves the others, and Undo puts each back in its place', async ({ page }) => {
  for (const day of ['Thursday', 'Friday', 'Saturday']) await setPlan(page, day)
  await openPlans(page)
  await cancel(page, 'Friday 7pm').tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Saturday 7pm'])
  await cancel(page, 'Thursday 7pm').tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Saturday 7pm'])
  await page.getByRole('button', { name: 'Undo', exact: true }).tap()
  await settle(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Friday 7pm', 'Saturday 7pm'])
  await expect(cancel(page, 'Thursday 7pm')).toBeFocused()
})

test('Undo glides a long list to the plan that came back', async ({ page }) => {
  for (const day of week) await setPlan(page, day)
  await openPlans(page)
  await cancel(page, 'Thursday 7pm').tap()
  await settle(page)
  const steps = await plans(page).evaluate(async (screen) => {
    const nextFrame = () => new Promise(requestAnimationFrame)
    screen.scrollTop = screen.scrollHeight
    await nextFrame()
    // How far a row that stays moves on the screen in each frame.
    const friday = [...screen.querySelectorAll('.plan')].find((row) => row.textContent?.includes('Friday'))!
    const places = [friday.getBoundingClientRect().y]
    screen.querySelector<HTMLElement>('.undo-bar button')!.click()
    for (let frame = 0; frame < 90; frame++) {
      await nextFrame()
      places.push(friday.getBoundingClientRect().y)
    }
    return places.slice(1).map((y, i) => Math.abs(y - places[i]))
  })
  const total = steps.reduce((sum, step) => sum + step, 0)
  expect(total).toBeGreaterThan(50)
  expect(Math.max(...steps)).toBeLessThan(total / 2)
  await expect(titles(page).first()).toBeInViewport({ ratio: 1 })
  await expect(cancel(page, 'Thursday 7pm')).toBeInViewport({ ratio: 1 })
  await expect(cancel(page, 'Thursday 7pm')).toBeFocused()
})

for (const count of [1, 2, 3, 4, 5, 6, 7]) {
  test(`with ${count} of 7 plans the screen only scrolls when they do not fit`, async ({ page }) => {
    const names = ['Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue', 'Wed'].slice(0, count)
    const kept = names.map((day, i) => ({ day, hour: 19, nudgeAt: 5340 + i * 1440 }))
    await page.evaluate((plans) => localStorage.setItem('price-bodyguard', JSON.stringify({ time: 5280, plans })), kept)
    await page.reload()
    await openPlans(page)
    /** How far the screen scrolls, and how far its last plan is below what can be seen, from the top and from the end. */
    const measure = () =>
      plans(page).evaluate((screen) => {
        const bar = screen.querySelector<HTMLElement>('.undo-bar')!
        const hidden = () => {
          const end = bar.inert ? screen.getBoundingClientRect().bottom : bar.getBoundingClientRect().top
          const last = [...screen.querySelectorAll('.plan')].at(-1)
          return last ? last.getBoundingClientRect().bottom - end : 0
        }
        screen.scrollTop = 0
        const atTop = hidden()
        screen.scrollTop = screen.scrollHeight
        return { scrolls: screen.scrollTop, atTop, atEnd: hidden() }
      })
    const check = async () => {
      await settle(page)
      await expect(async () => {
        const { scrolls, atTop, atEnd } = await measure()
        if (atTop <= 0) expect(scrolls).toBe(0)
        else expect(atEnd).toBeLessThan(1)
      }).toPass({ timeout: 2000 })
    }
    await check()
    await cancel(page, `${week[count - 1]} 7pm`).tap()
    await check()
    if (count === 1) return

    // From the end of the list, the line leaves without a jump.
    const steps = await plans(page).evaluate(async (screen) => {
      const heading = screen.querySelector('.plan-heading')!
      const bar = screen.querySelector<HTMLElement>('.undo-bar')!
      const places = [heading.getBoundingClientRect().y]
      for (let after = 0; after < 30; after += bar.inert ? 1 : 0) {
        await new Promise(requestAnimationFrame)
        places.push(heading.getBoundingClientRect().y)
      }
      return places.slice(1).map((y, i) => Math.abs(y - places[i]))
    })
    expect(Math.max(...steps)).toBeLessThan(30)
    await check()
  })
}

test('a plan kept by the app before it could hold more than one is still there', async ({ page }) => {
  await page.evaluate(() =>
    localStorage.setItem('price-bodyguard', '{"time":5280,"plan":{"day":"Thu","hour":19,"nudgeAt":5340}}'),
  )
  await page.reload()
  await expect(actionLabel(page)).toHaveText("Thursday 7pm. I'll nudge you at 5pm.")
  await setPlan(page, 'Friday')
  await page.reload()
  await openPlans(page)
  await expect(titles(page)).toHaveText(['Thursday 7pm', 'Friday 7pm'])
  await skip(page, 'to 5pm')
  await expect(message(page)).toContainText('ordering at 7 tonight, right?')
})

test('a plan for every day can be read to the end, and a moved one is brought into view', async ({ page }) => {
  for (const day of [...week].reverse()) await setPlan(page, day)
  await page.reload()
  await openPlans(page)
  await expect(titles(page)).toHaveText(week.map((day) => `${day} 7pm`))

  const { width } = page.viewportSize()!
  await page.mouse.move(width / 2, 300)
  await page.mouse.wheel(0, 3000)
  await expect(cancel(page, 'Wednesday 7pm')).toBeInViewport({ ratio: 1 })
  expect(await plans(page).evaluate((screen) => screen.scrollWidth <= screen.clientWidth)).toBe(true)

  // Coming back later starts at the top again.
  await plans(page).evaluate((screen) => screen.querySelector<HTMLElement>('.back')!.click())
  await settle(page)
  await openPlans(page)
  await expect(page.getByRole('heading', { name: 'Your plans' })).toBeInViewport({ ratio: 1 })

  await cancel(page, 'Wednesday 7pm').tap()
  await settle(page)
  await plans(page).evaluate((screen) => (screen.scrollTop = 0))
  await changePlan(page, 'Thursday 7pm', 'Wednesday')
  await expect(titles(page).last()).toHaveText('Wednesday 7pm')
  await expect(change(page, 'Wednesday 7pm')).toBeInViewport({ ratio: 1 })

  // One that takes another's place stops above the bar that offers to undo it.
  await plans(page).evaluate((screen) => (screen.scrollTop = 0))
  await changePlan(page, 'Friday 7pm', 'Wednesday', '6pm')
  await settle(page)
  await page.waitForTimeout(600)
  const row = (await change(page, 'Wednesday 6pm').boundingBox())!
  expect(row.y + row.height).toBeLessThanOrEqual((await page.locator('.undo-bar').boundingBox())!.y)
})
