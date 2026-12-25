import type { Area } from './areas'
import { clockFace, clockHour, formatTime, laterThatDay, type ClockTime } from './clock'
import { climbHour, feeRange, formatRange, type Hour } from './fees'
import { isWorthOrderingEarly, otherArea, planPromise, planReminder, saving, type ActivePlan } from './plan'

/** How long "Remind in 15 min" waits, in minutes. */
const reminderWait = 15

/** The one reminder the user can ask for after a plan's nudge. */
export type Reminder = { plan: ActivePlan; at: ClockTime }

/** A message on the lock screen. */
export type Nudge = {
  /** Before a climb, at the plan's own hour when waiting is fine, or the reminder the user asked for. */
  kind: 'early' | 'cheap' | 'reminder'
  /** The plan it is about. */
  plan: ActivePlan
  /** When it came. */
  at: ClockTime
  message: string
  /** Whether a reminder would still come in time to act on. */
  canRemind: boolean
}

/** The hour the fee climbs after a plan's nudge, if it still does that evening. */
function climbAfterNudge({ area, day, nudgeAt }: ActivePlan): Hour | undefined {
  return climbHour(area, day, clockHour(nudgeAt))
}

/**
 * When a plan's messages end: once the fee climbs, their advice is no longer true.
 * With no climb to come, the fee they name is for that hour only.
 */
function endOf(plan: ActivePlan): ClockTime {
  return laterThatDay(plan.nudgeAt, climbAfterNudge(plan) ?? clockHour(plan.nudgeAt) + 1)
}

/** Whether a plan's nudge can still come, or is waiting for an answer. */
export function isOpen(plan: ActivePlan, now: ClockTime): boolean {
  return now < endOf(plan)
}

export function remindLater(plan: ActivePlan, now: ClockTime): Reminder {
  return { plan, at: now + reminderWait }
}

/**
 * What is on the lock screen now, if anything. If nobody answers, it leaves when
 * the fee climbs. There is never more than one, because an evening
 * holds one plan or its reminder. It names the plan's area if that is not the one in use.
 */
export function currentNudge(
  plans: ActivePlan[],
  reminder: Reminder | undefined,
  now: ClockTime,
  areaInUse: Area,
): Nudge | undefined {
  if (reminder && now >= reminder.at && isOpen(reminder.plan, now)) {
    return { kind: 'reminder', plan: reminder.plan, at: reminder.at, message: reminderMessage(reminder, areaInUse), canRemind: false }
  }
  const plan = plans.find((plan) => now >= plan.nudgeAt && isOpen(plan, now))
  if (plan) {
    // The time to order is now, so there is no later order to be reminded of.
    if (!isWorthOrderingEarly(plan)) {
      return { kind: 'cheap', plan, at: plan.nudgeAt, message: cheapMessage(plan, areaInUse), canRemind: false }
    }
    const canRemind = now + reminderWait < endOf(plan)
    return { kind: 'early', plan, at: plan.nudgeAt, message: earlyMessage(plan, areaInUse), canRemind }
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

/** " in Bedok", when that is not the area in use. Drafted wording, waiting for the owner. */
function inOtherArea(plan: ActivePlan, areaInUse: Area): string {
  const area = otherArea(plan, areaInUse)
  return area ? ` in ${area}` : ''
}

/** When the fee climbs, for a nudge that comes before it does: 6 for 6pm. */
function climbTime(plan: ActivePlan): number {
  return climbAfterNudge(plan)! - 12
}

function orderBefore(plan: ActivePlan, time: string): string {
  return `Order before ${time} and you'll save around $${saving(plan)}.`
}

function greeting(plan: ActivePlan, areaInUse: Area): string {
  return `Hey, ordering at ${plan.hour - 12} tonight${inOtherArea(plan, areaInUse)}, right?`
}

function earlyMessage(plan: ActivePlan, areaInUse: Area): string {
  const climb = climbTime(plan)
  // Where the fee stays down for longer, it is not about to climb yet. Drafted
  // wording, waiting for the owner: see docs/for-owner.md.
  const advice =
    climb > 6
      ? `The fee climbs around ${climb}. ${orderBefore(plan, 'then')}`
      : `Delivery's about to get expensive. ${orderBefore(plan, `${climb}`)}`
  return `${greeting(plan, areaInUse)} ${advice}`
}

/** Drafted wording, waiting for the owner: see docs/for-owner.md. It claims no saving, because there is none. */
function cheapMessage(plan: ActivePlan, areaInUse: Area): string {
  return `${greeting(plan, areaInUse)} Delivery's cheap now, usually ${formatRange(feeRange(plan.area, plan.day, plan.hour))}. Good time to order.`
}

function reminderMessage({ plan }: Reminder, areaInUse: Area): string {
  return `Me again. The fee climbs around ${climbTime(plan)}${inOtherArea(plan, areaInUse)}. ${orderBefore(plan, 'then')}`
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

/** How long ago the nudge came: "now", "15 min ago" or, from an hour on, "1 hr ago". */
export function nudgeAge(nudge: Nudge, now: ClockTime): string {
  const minutes = now - nudge.at
  if (minutes === 0) return 'now'
  return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} hr ago`
}
