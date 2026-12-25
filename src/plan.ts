import type { Area } from './areas'
import { clockDay, clockHour, isSameDate, minutesPerDay, nextTimeAt, type ClockTime } from './clock'
import { averageFee, dayNames, feeRange, formatHour, formatRange, hours, isExpensive, worthwhileSaving, type Day, type Hour } from './fees'

/** When the user is ordering, and where the food goes. The fees are the ones for that area. */
export type Plan = { area: Area; day: Day; hour: Hour }

/** The plan's area when it is not the one in use, and so has to be named. */
export function otherArea(plan: Plan, areaInUse: Area): Area | undefined {
  return plan.area === areaInUse ? undefined : plan.area
}

/** The hours a meal can be planned for: 5pm to 10pm. */
export const mealHours = hours.filter((hour) => hour >= 17)

/** Early nudges come at 5pm, before fees climb. */
export const earlyHour: Hour = 17

/** What ordering at 5pm saves compared with the chosen hour, in dollars. */
export function saving({ area, day, hour }: Plan): number {
  return averageFee(area, day, hour) - averageFee(area, day, earlyHour)
}

/** Whether ordering early saves enough to be worth a nudge. */
export function isWorthOrderingEarly(plan: Plan): boolean {
  return saving(plan) >= worthwhileSaving
}

/** How far a meal can move, in hours, and still be the same meal. */
const nearby = 2

/**
 * The closest time worth moving an expensive meal to, if there is one. When an
 * earlier and a later one are as close, it is the later: the nudge already
 * covers ordering early.
 */
export function cheaperNearby({ area, day, hour }: Plan): Hour | undefined {
  if (!isExpensive(area, day, hour)) return
  const distance = (option: Hour) => Math.abs(option - hour)
  return mealHours
    .filter(
      (option) =>
        distance(option) <= nearby &&
        !isExpensive(area, day, option) &&
        averageFee(area, day, hour) - averageFee(area, day, option) >= worthwhileSaving,
    )
    .sort((a, b) => distance(a) - distance(b) || b - a)[0]
}

/** The hour the nudge comes: early if that saves enough, otherwise at the meal itself. */
function nudgeHour(plan: Plan): Hour {
  return isWorthOrderingEarly(plan) ? earlyHour : plan.hour
}

/** A plan the user has asked to be nudged about. */
export type ActivePlan = Plan & { nudgeAt: ClockTime }

/** Sets a plan. If today's nudge time has already gone, it is for the same day next week. */
export function activatePlan(plan: Plan, now: ClockTime): ActivePlan {
  return { ...plan, nudgeAt: nextTimeAt(now, plan.day, nudgeHour(plan)) }
}

/** Whether both are about one dinner. A nudge always comes on the evening of its meal. */
export function isSameEvening(a: ActivePlan, b: ActivePlan): boolean {
  return isSameDate(a.nudgeAt, b.nudgeAt)
}

/** Adds a plan. It takes the place of any other for that evening, so one dinner never nudges twice. */
export function addPlan(plans: ActivePlan[], added: ActivePlan): ActivePlan[] {
  return [...plans.filter((plan) => !isSameEvening(plan, added)), added]
}

/** Whether the nudge is for today's weekday, but a week from now. */
function isNextWeek({ day, nudgeAt }: ActivePlan, now: ClockTime): boolean {
  return day === clockDay(now) && nudgeAt - now >= minutesPerDay
}

/**
 * The plan's day and time. Once today's early nudge time has come, some of today's
 * times mean tonight and others next week, so it says which.
 */
export function formatPlan(plan: ActivePlan, now: ClockTime): string {
  const time = formatHour(plan.hour)
  if (isNextWeek(plan, now)) return `next ${dayNames[plan.day]} ${time}`
  if (plan.day === clockDay(now) && clockHour(now) >= earlyHour) return `tonight ${time}`
  return `${dayNames[plan.day]} ${time}`
}

/**
 * Offers a cheaper hour in place of an expensive plan. It can be tonight when the
 * plan is for next week, and then it says so. Drafted wording, waiting for the
 * owner: see docs/for-owner.md.
 */
export function cheaperOffer(plan: Plan, hour: Hour, now: ClockTime): string {
  const cheaper = { ...plan, hour }
  const movesToTonight = isNextWeek(activatePlan(plan, now), now) && !isNextWeek(activatePlan(cheaper, now), now)
  const time = movesToTonight ? `${formatHour(hour)} tonight` : formatHour(hour)
  return `Or eat at ${time}, usually ${formatRange(feeRange(plan.area, plan.day, hour))}`
}

/** Picking it up yourself, for when delivery is expensive. Drafted wording, waiting for the owner. */
export const pickUpOffer = 'Or pick it up yourself, no delivery fee'

function nextWeekPromise(plan: Plan): string {
  return `I'll nudge you at ${formatHour(nudgeHour(plan))} next ${dayNames[plan.day]}.`
}

/** What the app promises to do about a plan, if it is set now. */
export function nudgePromise(plan: Plan, now: ClockTime): string {
  if (isNextWeek(activatePlan(plan, now), now)) return nextWeekPromise(plan)
  if (!isWorthOrderingEarly(plan)) return "Cheap by then. I'll nudge you when it's time."
  return `I'll nudge you at ${formatHour(earlyHour)}, while it's ${formatRange(feeRange(plan.area, plan.day, earlyHour))}.`
}

/** The plan's day and time where they start a line: "Tonight 9pm". */
export function planTitle(plan: ActivePlan, now: ClockTime): string {
  const words = formatPlan(plan, now)
  return words[0].toUpperCase() + words.slice(1)
}

/** When the nudge comes, for next to the plan's day and time. */
export function planPromise(plan: Plan): string {
  return `I'll nudge you ${isWorthOrderingEarly(plan) ? `at ${formatHour(earlyHour)}` : 'then'}.`
}

/** The opening screen's line about a plan that is set and still to come. */
export function planReminder(plan: ActivePlan, now: ClockTime): string {
  if (isNextWeek(plan, now)) return nextWeekPromise(plan)
  return `${planTitle(plan, now)}. ${planPromise(plan)}`
}
