import { clockFace, formatTime, type ClockTime } from './clock'
import { climbHour, feeRange, formatRange } from './fees'
import { earlyHour, isWorthOrderingEarly, planPromise, planReminder, saving, type ActivePlan } from './plan'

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
  /** The plan it is about. */
  plan: ActivePlan
  /** When it came. */
  at: ClockTime
  message: string
  /** Whether a reminder would still come in time to act on. */
  canRemind: boolean
}

/** When a plan's messages end. After this their advice may no longer be true. */
const orderBy = (plan: ActivePlan): ClockTime => plan.nudgeAt + timeToOrder

/** Whether a plan's nudge can still come, or is waiting for an answer. */
export function isOpen(plan: ActivePlan, now: ClockTime): boolean {
  return now <= orderBy(plan)
}

export function remindLater(plan: ActivePlan, now: ClockTime): Reminder {
  return { plan, at: now + reminderWait }
}

/**
 * What is on the lock screen now, if anything. If nobody answers, it leaves once
 * the time to order has gone. There is never more than one, because an evening
 * holds one plan or its reminder.
 */
export function currentNudge(plans: ActivePlan[], reminder: Reminder | undefined, now: ClockTime): Nudge | undefined {
  if (reminder && now >= reminder.at && isOpen(reminder.plan, now)) {
    return { kind: 'reminder', plan: reminder.plan, at: reminder.at, message: reminderMessage(reminder), canRemind: false }
  }
  const plan = plans.find((plan) => now >= plan.nudgeAt && isOpen(plan, now))
  if (plan) {
    // The meal is now, so there is no later order to be reminded of.
    if (!isWorthOrderingEarly(plan)) {
      return { kind: 'cheap', plan, at: plan.nudgeAt, message: cheapMessage(plan), canRemind: false }
    }
    const canRemind = now + reminderWait < orderBy(plan)
    return { kind: 'early', plan, at: plan.nudgeAt, message: earlyMessage(plan), canRemind }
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

/** What is coming, and what to do about it. The words for a climb around 6pm depend on the message. */
function climbAdvice(plan: ActivePlan, climbsSoon: string): string {
  const climb = climbHour(plan.area, plan.day, earlyHour)!
  const save = `and you'll save around $${saving(plan)}.`
  if (climb === earlyHour + 1) return `${climbsSoon} Order by ${clockFace(orderBy(plan))} ${save}`
  // The fee stays down for longer, so there is no such hurry. Drafted wording,
  // waiting for the owner: see docs/for-owner.md.
  return `The fee climbs around ${climb - 12}. Order before then ${save}`
}

function greeting(plan: ActivePlan): string {
  return `Hey, dinner at ${plan.hour - 12} tonight, right?`
}

function earlyMessage(plan: ActivePlan): string {
  return `${greeting(plan)} ${climbAdvice(plan, "Delivery's about to get expensive.")}`
}

/** Drafted wording, waiting for the owner: see docs/for-owner.md. It claims no saving, because there is none. */
function cheapMessage(plan: ActivePlan): string {
  return `${greeting(plan)} Delivery's cheap now, usually ${formatRange(feeRange(plan.area, plan.day, plan.hour))}. Good time to order.`
}

function reminderMessage({ plan, at }: Reminder): string {
  return `Me again. ${climbAdvice(plan, `${orderBy(plan) - at} minutes left before the fee climbs.`)}`
}

/** What the app promises while a reminder is on its way. */
function reminderPromise({ at }: Reminder): string {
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
export function comingNudges(plans: ActivePlan[], reminder: Reminder | undefined, now: ClockTime): ComingNudge[] {
  const coming = plans
    .filter((plan) => now < plan.nudgeAt)
    .sort((a, b) => a.nudgeAt - b.nudgeAt)
    .map((plan): ComingNudge => ({ kind: 'plan', plan, promise: planPromise(plan) }))
  if (!reminder || now >= reminder.at) return coming
  return [{ kind: 'reminder', plan: reminder.plan, promise: reminderPromise(reminder) }, ...coming]
}

/** The opening screen's line about something still to come. */
export function openingLine({ kind, plan, promise }: ComingNudge, now: ClockTime): string {
  return kind === 'reminder' ? promise : planReminder(plan, now)
}

/** What was just cancelled. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function cancelNotice(titles: string[]): string {
  return titles.length === 1 ? `${titles[0]} cancelled.` : `${titles.length} plans cancelled.`
}

/** What made way for a plan moved to its evening. Drafted wording too. */
export function replaceNotice(title: string): string {
  return `${title} replaced.`
}

/** How long ago the nudge came: "now" or "15 min ago". */
export function nudgeAge(nudge: Nudge, now: ClockTime): string {
  const minutes = now - nudge.at
  return minutes === 0 ? 'now' : `${minutes} min ago`
}
