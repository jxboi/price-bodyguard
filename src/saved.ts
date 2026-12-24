import { clockStart, isClockTime, type ClockTime } from './clock'
import { days } from './fees'
import type { Reminder } from './nudge'
import { mealHours, type ActivePlan } from './plan'
import { isSeenFee, type SeenFee } from './shared'

/** What has to survive closing the app. The time is here only because the clock is simulated. */
export type Saved = { time: ClockTime; plans: ActivePlan[]; reminder?: Reminder; seen: SeenFee[] }

/** What was kept before fees could be added. */
type SavedNoFees = Omit<Saved, 'seen'> & { seen?: undefined }

/** What was kept before the app could hold more than one plan. */
type SavedOnePlan = { time: ClockTime; plan?: ActivePlan; reminder?: Reminder; seen?: undefined }

const key = 'price-bodyguard'

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

function isActivePlan(value: unknown): value is ActivePlan {
  return (
    isObject(value) &&
    days.some((day) => day === value.day) &&
    mealHours.some((hour) => hour === value.hour) &&
    isClockTime(value.nudgeAt)
  )
}

function isReminder(value: unknown): value is Reminder {
  return isObject(value) && isActivePlan(value.plan) && isClockTime(value.at)
}

function isSaved(value: unknown): value is Saved | SavedNoFees | SavedOnePlan {
  return (
    isObject(value) &&
    isClockTime(value.time) &&
    (value.plans === undefined || (Array.isArray(value.plans) && value.plans.every(isActivePlan))) &&
    (value.plan === undefined || isActivePlan(value.plan)) &&
    (value.reminder === undefined || isReminder(value.reminder)) &&
    (value.seen === undefined || (Array.isArray(value.seen) && value.seen.every((fee) => isObject(fee) && isSeenFee(fee))))
  )
}

/** What was there when the app was last open, or a fresh start if that is missing or unreadable. */
export function load(): Saved {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (isSaved(saved)) {
      const { time, reminder, seen = [] } = saved
      if ('plans' in saved) return { time, plans: saved.plans, reminder, seen }
      return { time, plans: saved.plan ? [saved.plan] : [], reminder, seen }
    }
  } catch {
    // Storage can be switched off, or hold something else. The app works without it.
  }
  return { time: clockStart, plans: [], seen: [] }
}

export function save(saved: Saved) {
  try {
    localStorage.setItem(key, JSON.stringify(saved))
  } catch {
    // Storage is off or full: the plan still works until the app is closed.
  }
}

export function forget() {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage is off, so there is nothing to forget.
  }
}
