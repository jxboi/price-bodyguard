import { areas, firstArea, type Area } from './areas'
import { clockStart, isClockTime, type ClockTime } from './clock'
import { days } from './fees'
import type { Reminder } from './nudge'
import { mealHours, type ActivePlan } from './plan'
import { isSeenFee, type SeenFee } from './shared'

/** What has to survive closing the app. The time is here only because the clock is simulated. */
export type Saved = { time: ClockTime; area: Area; plans: ActivePlan[]; reminder?: Reminder; seen: SeenFee[] }

/** A plan as it may have been kept, before there were areas too. */
type KeptPlan = Omit<ActivePlan, 'area'> & { area?: Area }

/** An added fee as it may have been kept, before there were areas too. */
type KeptFee = Omit<SeenFee, 'area'> & { area?: Area }

/** What may have been kept. Areas, fees and holding more than one plan each came later. */
type Kept = {
  time: ClockTime
  area?: Area
  plans?: KeptPlan[]
  plan?: KeptPlan
  reminder?: Omit<Reminder, 'plan'> & { plan: KeptPlan }
  seen?: KeptFee[]
}

const key = 'price-bodyguard'

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const isAreaOrMissing = (value: unknown) => value === undefined || areas.some((area) => area === value)

function isKeptPlan(value: unknown): value is KeptPlan {
  return (
    isObject(value) &&
    isAreaOrMissing(value.area) &&
    days.some((day) => day === value.day) &&
    mealHours.some((hour) => hour === value.hour) &&
    isClockTime(value.nudgeAt)
  )
}

function isKeptFee(value: unknown): boolean {
  return isObject(value) && isAreaOrMissing(value.area) && isSeenFee(value)
}

function isReminder(value: unknown): boolean {
  return isObject(value) && isKeptPlan(value.plan) && isClockTime(value.at)
}

function isKept(value: unknown): value is Kept {
  return (
    isObject(value) &&
    isClockTime(value.time) &&
    isAreaOrMissing(value.area) &&
    (value.plans === undefined || (Array.isArray(value.plans) && value.plans.every(isKeptPlan))) &&
    (value.plan === undefined || isKeptPlan(value.plan)) &&
    (value.reminder === undefined || isReminder(value.reminder)) &&
    (value.seen === undefined || (Array.isArray(value.seen) && value.seen.every(isKeptFee)))
  )
}

/** Before there were areas, every plan and fee was for the first one. */
const withArea = <T extends { area?: Area }>(kept: T) => ({ ...kept, area: kept.area ?? firstArea })

/** What was there when the app was last open, or a fresh start if that is missing or unreadable. */
export function load(): Saved {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (isKept(kept)) {
      const { time, area = firstArea, plan, plans = plan ? [plan] : [], reminder, seen = [] } = kept
      return {
        time,
        area,
        plans: plans.map(withArea),
        reminder: reminder && { ...reminder, plan: withArea(reminder.plan) },
        seen: seen.map(withArea),
      }
    }
  } catch {
    // Storage can be switched off, or hold something else. The app works without it.
  }
  return { time: clockStart, area: firstArea, plans: [], seen: [] }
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
