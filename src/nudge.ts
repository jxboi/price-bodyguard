import { clockFace, type ClockTime } from './clock'
import { isWorthOrderingEarly, saving, type ActivePlan } from './plan'

/** How long after the nudge the fee is still low, in minutes. */
const timeToOrder = 30

/**
 * Whether the plan's nudge is on the lock screen. If nobody answers, it leaves once
 * its "Order by" time has gone, because its advice is no longer true.
 */
export function isNudging(plan: ActivePlan, now: ClockTime): boolean {
  // Nudges for meals that are cheap by then have no message yet: see cheap-later in features.json.
  return isWorthOrderingEarly(plan) && now >= plan.nudgeAt && now <= plan.nudgeAt + timeToOrder
}

/** What the app says after "Got it". */
export const gotItReply = 'Nice. Enjoy your dinner.'

/** How long a reply stays before the app comes back, in milliseconds: time to read one short line. */
export const replyDuration = 3000

export function nudgeMessage(plan: ActivePlan): string {
  const orderBy = clockFace(plan.nudgeAt + timeToOrder)
  return `Hey, dinner at ${plan.hour - 12} tonight, right? Delivery's about to get expensive. Order by ${orderBy} and you'll save around $${saving(plan)}.`
}

/** How long ago the nudge came: "now" or "15 min ago". */
export function nudgeAge(plan: ActivePlan, now: ClockTime): string {
  const minutes = now - plan.nudgeAt
  return minutes === 0 ? 'now' : `${minutes} min ago`
}
