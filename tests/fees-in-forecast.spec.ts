import { expect, test, type Page } from '@playwright/test'
import { areas, type Area } from '../src/areas'
import { clockStart, nextTimeAt } from '../src/clock'
import { averageFee, days, formatRange, hours, isExpensive, rangeAround, type Day, type Hour } from '../src/fees'
import { usualFeeWith } from '../src/forecast'
import { addSeenFee, removeFeeSeenNow, type SeenFee } from '../src/shared'

/** Made-up fees seen at the same day and hour, one a week, from when the clock starts. */
function weekly(day: Day, hour: Hour, fees: number[], area: Area = 'Tampines'): SeenFee[] {
  let at = clockStart - 1
  return fees.map((fee) => {
    at = nextTimeAt(at, day, hour)
    return { area, at, fee }
  })
}

/** The usual fee for Thursday 7pm, $14 in the sample, after each week. */
function eachWeek(fees: number[], step?: number): number[] {
  const seen = weekly('Thu', 19, fees)
  return seen.map((_, week) => usualFeeWith(seen.slice(0, week + 1), 'Tampines', 'Thu', 19, step))
}

const rounded = (fees: number[]) => fees.map((fee) => Math.round(fee * 10) / 10)
const ranges = (fees: number[]) => fees.map((fee) => formatRange(rangeAround(fee)))

test.describe('the rule', () => {
  // It has no screen, so one run is enough.
  test.skip(({ viewport }) => viewport?.width !== 390)

  test('with no fees it gives the sample prices exactly', () => {
    for (const area of areas) {
      for (const day of days) {
        for (const hour of hours) expect(usualFeeWith([], area, day, hour)).toBe(averageFee(area, day, hour))
      }
    }
  })

  test('a fee moves its own area, day and hour, its own way, and no other', () => {
    for (const from of areas) {
      for (const [fee, way] of [[22, 1], [6, -1]]) {
        const seen = weekly('Thu', 19, [fee], from)
        for (const area of areas) {
          for (const day of days) {
            for (const hour of hours) {
              const moved = Math.sign(usualFeeWith(seen, area, day, hour) - averageFee(area, day, hour))
              const isOwn = area === from && day === 'Thu' && hour === 19
              expect(moved, `${from}: ${area} ${day} ${hour}`).toBe(isOwn ? way : 0)
            }
          }
        }
      }
    }
  })

  test('fees seen in two areas at the same time each move their own', () => {
    const seen = [...weekly('Thu', 19, [20, 20]), ...weekly('Thu', 19, [6], 'Bedok')]
    expect(usualFeeWith(seen, 'Tampines', 'Thu', 19)).toBe(usualFeeWith(weekly('Thu', 19, [20, 20]), 'Tampines', 'Thu', 19))
    expect(usualFeeWith(seen, 'Bedok', 'Thu', 19)).toBeCloseTo(10)
  })

  test('changing or removing a fee changes the usual fee with it', () => {
    const [seen] = weekly('Thu', 19, [26])
    const changed = addSeenFee([seen], { ...seen, at: seen.at + 15, fee: 20 })
    expect(usualFeeWith(changed, 'Tampines', 'Thu', 19)).toBeCloseTo(16)
    expect(usualFeeWith(removeFeeSeenNow(changed, 'Tampines', seen.at), 'Tampines', 'Thu', 19)).toBe(14)
  })

  test('the order fees are kept in does not matter, only when they were seen', () => {
    const seen = weekly('Thu', 19, [30, 14, 8])
    expect(usualFeeWith([...seen].reverse(), 'Tampines', 'Thu', 19)).toBe(usualFeeWith(seen, 'Tampines', 'Thu', 19))
  })
})

test.describe('made-up weeks of Thursday 7pm', () => {
  test.skip(({ viewport }) => viewport?.width !== 390)

  test('really $20: it gets most of the way in three weeks', () => {
    const weeks = eachWeek([20, 20, 20, 20, 20])
    expect(rounded(weeks)).toEqual([16, 17.3, 18.2, 18.8, 19.2])
    expect(ranges(weeks)).toEqual(['$13 to $19', '$14 to $21', '$15 to $22', '$15 to $23', '$15 to $23'])
  })

  test('one odd $30: it is within $2 again after three usual weeks', () => {
    expect(rounded(eachWeek([30, 14, 14, 14]))).toEqual([19.3, 17.6, 16.4, 15.6])
  })

  test('one odd $5: a third keeps the hour expensive, a half would not', () => {
    expect(isExpensive('Tampines', 'Thu', 19)).toBe(true)
    expect(eachWeek([5])[0]).toBeCloseTo(11)
    // Under $10 the hour no longer counts as expensive.
    expect(eachWeek([5], 1 / 2)[0]).toBeCloseTo(9.5)
  })

  test('dearer after ten usual weeks: a plain average would be far behind', () => {
    const fees = [...Array(10).fill(14), 20, 20, 20]
    expect(rounded(eachWeek(fees)).at(-1)).toBe(18.2)
    // The same trust in one first fee, but every fee counts the same however old it is.
    const plain = (14 * 2 + fees.reduce((sum, fee) => sum + fee, 0)) / (2 + fees.length)
    expect(plain).toBeCloseTo(15.2)
  })

  test('only added when it is dear: the usual fee ends up too high', () => {
    // The fee swings between $10 and $18, so $14 is right, but only the $18 weeks get added.
    expect(rounded(eachWeek([18, 18, 18, 18, 18, 18])).at(-1)).toBe(17.6)
  })
})

/** What every screen that shows a usual fee says, from Thursday 4pm three weeks on until the nudge. */
async function walk(page: Page, seen: SeenFee[]): Promise<string[]> {
  const said: string[] = []
  const read = async (screen: string) => {
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((change) => change.finished)))
    said.push(await page.locator(screen).innerText())
  }
  const time = weekly('Thu', 16, [0, 0, 0, 0])[3].at
  await page.goto('/')
  await page.evaluate((saved) => localStorage.setItem('price-bodyguard', JSON.stringify(saved)), { time, plans: [], seen })
  await page.reload()
  await read('.opening-screen')

  await page.locator('.opening-screen .main-button').tap()
  await read('.plan-screen')
  await page.locator('.plan-screen .main-button').tap()
  await read('.opening-screen')
  await page.getByRole('button', { name: 'See your plans' }).tap()
  await read('.plans-screen')
  await page.getByRole('button', { name: 'Skip to 5pm', exact: true }).tap()
  await read('.nudge-message')
  return said
}

test('in the app, weeks of dear fees leave the sample prices as they are', async ({ page }) => {
  const dear = hours.flatMap((hour) => weekly('Thu', hour, [30, 30, 30]))
  // The rule itself would change every one of these hours.
  for (const hour of hours) expect(usualFeeWith(dear, 'Tampines', 'Thu', hour)).toBeGreaterThan(20)

  const said = await walk(page, dear)
  expect(said[0]).toContain('$3 to $5')
  expect(said[1]).toContain('$11 to $17')
  expect(said[3]).toContain('$11 to $17')
  expect(said[4]).toContain("you'll save around $9")
  // The fees are kept, so it is not for want of them.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('price-bodyguard')!).seen)).toHaveLength(21)
  expect(await walk(page, [])).toEqual(said)
})
