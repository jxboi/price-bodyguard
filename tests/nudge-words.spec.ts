import { expect, test } from '@playwright/test'
import { advice } from '../src/advice'
import { areas } from '../src/areas'
import { clockHour } from '../src/clock'
import { days, isExpensive } from '../src/fees'
import { currentNudge, nudgeAge, remindLater } from '../src/nudge'
import { activatePlan, isWorthOrderingEarly, mealHours, saving } from '../src/plan'

// The rules have no screen, so one run is enough.
test.skip(({ viewport }) => viewport?.width !== 390)

/** A time before every nudge of the week. */
const monday4pm = 16 * 60

for (const area of areas) {
  test(`in ${area} the nudge and reminder agree with the fees, for every day and meal time`, () => {
    for (const day of days) {
      for (const hour of mealHours) {
        const about = `${area} ${day} ${hour - 12}pm`
        const plan = activatePlan({ area, day, hour }, monday4pm)
        const nudge = currentNudge([plan], undefined, plan.nudgeAt, area)!
        if (!isWorthOrderingEarly(plan)) {
          // It comes at the meal and says the fee is cheap.
          expect(nudge.kind, about).toBe('cheap')
          expect(plan.nudgeAt % (24 * 60), about).toBe(hour * 60)
          expect(isExpensive(area, day, hour), about).toBe(false)
          continue
        }
        expect(plan.nudgeAt % (24 * 60), about).toBe(17 * 60)
        const reminder = remindLater(plan, plan.nudgeAt)
        const reminded = currentNudge([], reminder, reminder.at, area)!.message
        // What the opening screen says at 5pm that day.
        const climb = advice(area, day, 17).match(/Climbs around (\d+)pm/)![1]
        const greeting = `Hey, ordering at ${hour - 12} tonight, right?`
        const save = `and you'll save around $${saving(plan)}.`
        if (climb === '6') {
          expect(nudge.message, about).toBe(`${greeting} Delivery's about to get expensive. Order before 6 ${save}`)
          expect(reminded, about).toBe(`Me again. The fee climbs around 6. Order before then ${save}`)
        } else {
          expect(nudge.message, about).toBe(`${greeting} The fee climbs around ${climb}. Order before then ${save}`)
          expect(reminded, about).toBe(`Me again. The fee climbs around ${climb}. Order before then ${save}`)
        }
      }
    }
  })
}

test('messages leave when the fee climbs, and a reminder is offered only while it comes before that', () => {
  for (const area of areas) {
    for (const day of days) {
      const climb = Number(advice(area, day, 17).match(/Climbs around (\d+)pm/)![1])
      for (const hour of mealHours) {
        const plan = activatePlan({ area, day, hour }, monday4pm)
        if (!isWorthOrderingEarly(plan)) continue
        const climbAt = plan.nudgeAt + (climb - 5) * 60
        const reminder = remindLater(plan, plan.nudgeAt)
        for (let now = plan.nudgeAt; now <= climbAt; now += 15) {
          const about = `${area} ${day} ${hour - 12}pm, ${now - plan.nudgeAt} minutes after 5pm`
          const nudge = currentNudge([plan], undefined, now, area)
          expect(nudge?.canRemind, about).toBe(now === climbAt ? undefined : now + 15 < climbAt)
          const reminded = currentNudge([], reminder, now, area)
          expect(reminded !== undefined, about).toBe(now >= reminder.at && now < climbAt)
        }
      }
    }
  }
})

test('the age of any nudge or reminder is one of a few short ones', () => {
  const ages = new Set<string>()
  for (const area of areas) {
    for (const day of days) {
      for (const hour of mealHours) {
        const plan = activatePlan({ area, day, hour }, monday4pm)
        const reminder = remindLater(plan, plan.nudgeAt)
        for (let now = plan.nudgeAt; clockHour(now) <= 22; now += 15) {
          for (const nudge of [currentNudge([plan], undefined, now, area), currentNudge([], reminder, now, area)]) {
            if (nudge) ages.add(nudgeAge(nudge, now))
          }
        }
      }
    }
  }
  expect([...ages].sort()).toEqual(['1 hr ago', '15 min ago', '30 min ago', '45 min ago', 'now'])
})

test('only Punggol climbs later than 6pm, from Monday to Thursday', () => {
  const late = areas.flatMap((area) =>
    days.filter((day) => !advice(area, day, 17).endsWith('Climbs around 6pm.')).map((day) => `${area} ${day}`),
  )
  expect(late).toEqual(['Punggol Mon', 'Punggol Tue', 'Punggol Wed', 'Punggol Thu'])
})
