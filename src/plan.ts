import { clockDay, minutesPerDay, nextTimeAt, type ClockTime } from './clock'
import { averageFee, dayNames, feeRange, formatHour, formatRange, hours, isExpensive, worthwhileSaving, type Day, type Hour } from './fees'

/** When the user is eating. */
export type Plan = { day: Day; hour: Hour }

/** The hours a meal can be planned for: 5pm to 10pm. */
export const mealHours = hours.filter((hour) => hour >= 17)

/** Early nudges come at 5pm, before fees climb. */
export const earlyHour: Hour = 17

/** What ordering at 5pm saves compared with the chosen hour, in dollars. */
export function saving({ day, hour }: Plan): number {
  return averageFee(day, hour) - averageFee(day, earlyHour)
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
export function cheaperNearby({ day, hour }: Plan): Hour | undefined {
  if (!isExpensive(day, hour)) return
  const distance = (option: Hour) => Math.abs(option - hour)
  return mealHours
    .filter(
      (option) =>
        distance(option) <= nearby &&
        !isExpensive(day, option) &&
        averageFee(day, hour) - averageFee(day, option) >= worthwhileSaving,
    )
    .sort((a, b) => distance(a) - distance(b) || b - a)[0]
}

/** Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function cheaperOffer(day: Day, hour: Hour): string {
  return `Or eat at ${formatHour(hour)}, usually ${formatRange(feeRange(day, hour))}`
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

/** Whether the nudge is for today's weekday, but a week from now. */
function isNextWeek({ day, nudgeAt }: ActivePlan, now: ClockTime): boolean {
  return day === clockDay(now) && nudgeAt - now >= minutesPerDay
}

export function formatPlan({ day, hour }: Plan): string {
  return `${dayNames[day]} ${formatHour(hour)}`
}

function nextWeekPromise(plan: Plan): string {
  return `I'll nudge you at ${formatHour(nudgeHour(plan))} next ${dayNames[plan.day]}.`
}

/** What the app promises to do about a plan, if it is set now. */
export function nudgePromise(plan: Plan, now: ClockTime): string {
  if (isNextWeek(activatePlan(plan, now), now)) return nextWeekPromise(plan)
  if (!isWorthOrderingEarly(plan)) return "Cheap by then. I'll nudge you when it's time."
  return `I'll nudge you at ${formatHour(earlyHour)}, while it's ${formatRange(feeRange(plan.day, earlyHour))}.`
}

/** The opening screen's line about a plan that is set and still to come. */
export function planReminder(plan: ActivePlan, now: ClockTime): string {
  if (isNextWeek(plan, now)) return nextWeekPromise(plan)
  const when = isWorthOrderingEarly(plan) ? `at ${formatHour(earlyHour)}` : 'then'
  return `${formatPlan(plan)}. I'll nudge you ${when}.`
}
