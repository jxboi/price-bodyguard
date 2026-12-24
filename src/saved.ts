import { clockStart, isClockTime, type ClockTime } from './clock'
import { days } from './fees'
import type { Reminder } from './nudge'
import { mealHours, type ActivePlan } from './plan'

/** What has to survive closing the app. The time is here only because the clock is simulated. */
export type Saved = { time: ClockTime; plan?: ActivePlan; reminder?: Reminder }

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

function isSaved(value: unknown): value is Saved {
  return (
    isObject(value) &&
    isClockTime(value.time) &&
    (value.plan === undefined || isActivePlan(value.plan)) &&
    (value.reminder === undefined || isReminder(value.reminder))
  )
}

/** What was there when the app was last open, or a fresh start if that is missing or unreadable. */
export function load(): Saved {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (isSaved(saved)) return saved
  } catch {
    // Storage can be switched off, or hold something else. The app works without it.
  }
  return { time: clockStart }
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
