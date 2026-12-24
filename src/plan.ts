import { averageFee, dayNames, feeRange, formatHour, formatRange, hours, type Day, type Hour } from './fees'

/** When the user is eating. */
export type Plan = { day: Day; hour: Hour }

/** The hours a meal can be planned for: 5pm to 10pm. */
export const mealHours = hours.filter((hour) => hour >= 17)

/** Early nudges come at 5pm, before fees climb. */
const earlyHour: Hour = 17

/** The least an early order must save, in dollars, for an early nudge to be worth it. */
const worthwhileSaving = 3

/** What ordering at 5pm saves compared with the chosen hour, in dollars. */
function saving({ day, hour }: Plan): number {
  return averageFee(day, hour) - averageFee(day, earlyHour)
}

/** The hour the nudge comes: early if that saves enough, otherwise at the meal itself. */
export function nudgeHour(plan: Plan): Hour {
  return saving(plan) >= worthwhileSaving ? earlyHour : plan.hour
}

export function formatPlan({ day, hour }: Plan): string {
  return `${dayNames[day]} ${formatHour(hour)}`
}

/** What the app promises to do about a plan. */
export function nudgePromise(plan: Plan): string {
  const nudgeAt = nudgeHour(plan)
  if (nudgeAt === plan.hour) return "Cheap by then. I'll nudge you when it's time."
  return `I'll nudge you at ${formatHour(nudgeAt)}, while it's ${formatRange(feeRange(plan.day, nudgeAt))}.`
}
