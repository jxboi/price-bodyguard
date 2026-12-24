import { clockFace, formatTime, type ClockTime } from './clock'
import { feeRange, formatRange } from './fees'
import { isWorthOrderingEarly, planPromise, saving, type ActivePlan } from './plan'

/** How long a plan's nudge is good for, in minutes. The early one says so with its "Order by" time. */
const timeToOrder = 30

/** How long "Remind in 15 min" waits, in minutes. */
const reminderWait = 15

/** The one reminder the user can ask for after a plan's nudge. */
export type Reminder = { plan: ActivePlan; at: ClockTime }

/** A message on the lock screen. */
export type Nudge = {
  /** Before a climb, at the meal itself when waiting is fine, or the reminder the user asked for. */
  kind: 'early' | 'cheap' | 'reminder'
  /** When it came. */
  at: ClockTime
  message: string
  /** Whether a reminder would still come in time to act on. */
  canRemind: boolean
}

/** When a plan's messages end. After this their advice may no longer be true. */
const orderBy = (plan: ActivePlan): ClockTime => plan.nudgeAt + timeToOrder

export function remindLater(plan: ActivePlan, now: ClockTime): Reminder {
  return { plan, at: now + reminderWait }
}

/**
 * What is on the lock screen now, if anything. If nobody answers, it leaves once
 * the time to order has gone.
 */
export function currentNudge(plan: ActivePlan | undefined, reminder: Reminder | undefined, now: ClockTime): Nudge | undefined {
  if (reminder && now >= reminder.at && now <= orderBy(reminder.plan)) {
    return { kind: 'reminder', at: reminder.at, message: reminderMessage(reminder), canRemind: false }
  }
  if (plan && now >= plan.nudgeAt && now <= orderBy(plan)) {
    // The meal is now, so there is no later order to be reminded of.
    if (!isWorthOrderingEarly(plan)) {
      return { kind: 'cheap', at: plan.nudgeAt, message: cheapMessage(plan), canRemind: false }
    }
    const canRemind = now + reminderWait < orderBy(plan)
    return { kind: 'early', at: plan.nudgeAt, message: earlyMessage(plan), canRemind }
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

function greeting(plan: ActivePlan): string {
  return `Hey, dinner at ${plan.hour - 12} tonight, right?`
}

function earlyMessage(plan: ActivePlan): string {
  return `${greeting(plan)} Delivery's about to get expensive. ${orderAdvice(plan)}`
}

/** Drafted wording, waiting for the owner: see docs/for-owner.md. It claims no saving, because there is none. */
function cheapMessage(plan: ActivePlan): string {
  return `${greeting(plan)} Delivery's cheap now, usually ${formatRange(feeRange(plan.day, plan.hour))}. Good time to order.`
}

function reminderMessage({ plan, at }: Reminder): string {
  return `Me again. ${orderBy(plan) - at} minutes left before the fee climbs. ${orderAdvice(plan)}`
}

/** The opening screen's line while a reminder is on its way. */
export function reminderPromise({ at }: Reminder): string {
  return `I'll nudge you again at ${formatTime(at)}.`
}

/** A plan the user will still hear about, and what the app promises to do. */
export type ComingNudge = {
  /** Whether the plan's own nudge is still to come, or the reminder after it. */
  kind: 'plan' | 'reminder'
  plan: ActivePlan
  promise: string
}

/** Everything still to come, soonest first. A reminder is always for tonight, so it leads. */
export function comingNudges(plan: ActivePlan | undefined, reminder: Reminder | undefined, now: ClockTime): ComingNudge[] {
  const coming: ComingNudge[] = []
  if (reminder && now < reminder.at) coming.push({ kind: 'reminder', plan: reminder.plan, promise: reminderPromise(reminder) })
  if (plan && now < plan.nudgeAt) coming.push({ kind: 'plan', plan, promise: planPromise(plan) })
  return coming
}

/** What was just cancelled. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function cancelNotice(titles: string[]): string {
  return titles.length === 1 ? `${titles[0]} cancelled.` : `${titles.length} plans cancelled.`
}

/** How long ago the nudge came: "now" or "15 min ago". */
export function nudgeAge(nudge: Nudge, now: ClockTime): string {
  const minutes = now - nudge.at
  return minutes === 0 ? 'now' : `${minutes} min ago`
}
