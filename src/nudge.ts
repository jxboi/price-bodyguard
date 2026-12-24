import { clockFace, formatTime, type ClockTime } from './clock'
import { isWorthOrderingEarly, saving, type ActivePlan } from './plan'

/** How long after the nudge the fee is still low, in minutes. */
const timeToOrder = 30

/** How long "Remind in 15 min" waits, in minutes. */
const reminderWait = 15

/** The one reminder the user can ask for after a plan's nudge. */
export type Reminder = { plan: ActivePlan; at: ClockTime }

/** A message on the lock screen. */
export type Nudge = {
  kind: 'first' | 'reminder'
  /** When it came. */
  at: ClockTime
  message: string
  /** Whether a reminder would still come in time to act on. */
  canRemind: boolean
}

/** When the low fee ends. After this a message's advice is no longer true. */
const orderBy = (plan: ActivePlan): ClockTime => plan.nudgeAt + timeToOrder

export function remindLater(plan: ActivePlan, now: ClockTime): Reminder {
  return { plan, at: now + reminderWait }
}

/**
 * What is on the lock screen now, if anything. If nobody answers, it leaves once
 * its "Order by" time has gone.
 */
export function currentNudge(plan: ActivePlan | undefined, reminder: Reminder | undefined, now: ClockTime): Nudge | undefined {
  if (reminder && now >= reminder.at && now <= orderBy(reminder.plan)) {
    return { kind: 'reminder', at: reminder.at, message: reminderMessage(reminder), canRemind: false }
  }
  // Nudges for meals that are cheap by then have no message yet: see cheap-later in features.json.
  if (plan && isWorthOrderingEarly(plan) && now >= plan.nudgeAt && now <= orderBy(plan)) {
    const canRemind = now + reminderWait < orderBy(plan)
    return { kind: 'first', at: plan.nudgeAt, message: nudgeMessage(plan), canRemind }
  }
}

/** What the app says after "Got it". */
export const gotItReply = 'Nice. Enjoy your dinner.'

/** What the app says after "Remind in 15 min". */
export function remindReply({ at }: Reminder): string {
  return `Sure. Back at ${clockFace(at)}.`
}

/** How long a reply stays before the app comes back, in milliseconds: time to read one short line. */
export const replyDuration = 3000

function orderAdvice(plan: ActivePlan): string {
  return `Order by ${clockFace(orderBy(plan))} and you'll save around $${saving(plan)}.`
}

function nudgeMessage(plan: ActivePlan): string {
  return `Hey, dinner at ${plan.hour - 12} tonight, right? Delivery's about to get expensive. ${orderAdvice(plan)}`
}

function reminderMessage({ plan, at }: Reminder): string {
  return `Me again. ${orderBy(plan) - at} minutes left before the fee climbs. ${orderAdvice(plan)}`
}

/** The opening screen's line while a reminder is on its way. */
export function reminderPromise({ at }: Reminder): string {
  return `I'll nudge you again at ${formatTime(at)}.`
}

/** How long ago the nudge came: "now" or "15 min ago". */
export function nudgeAge(nudge: Nudge, now: ClockTime): string {
  const minutes = now - nudge.at
  return minutes === 0 ? 'now' : `${minutes} min ago`
}
