import { sampleFees, type Area } from './areas'

export type Day = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun'

export const days: Day[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export const dayNames: Record<Day, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
}

/** Hours are on the 24-hour clock, so 16 is 4pm. */
export type Hour = 16 | 17 | 18 | 19 | 20 | 21 | 22

export const hours: Hour[] = [16, 17, 18, 19, 20, 21, 22]

export type FeeRange = { low: number; high: number }

export function averageFee(area: Area, day: Day, hour: Hour): number {
  return sampleFees[area][day][hours.indexOf(hour)]
}

/** The usual range is 80% to 120% of the average, in whole dollars. */
export function rangeAround(average: number): FeeRange {
  return { low: Math.round(average * 0.8), high: Math.round(average * 1.2) }
}

export function feeRange(area: Area, day: Day, hour: Hour): FeeRange {
  return rangeAround(averageFee(area, day, hour))
}

export function formatRange({ low, high }: FeeRange): string {
  return `$${low} to $${high}`
}

/** An average of $10 or more counts as expensive. */
export function isExpensive(area: Area, day: Day, hour: Hour): boolean {
  return averageFee(area, day, hour) >= 10
}

/** The least a better time must save, in dollars, for it to be worth mentioning. */
export const worthwhileSaving = 3

/** The first hour after this one that is dearer by enough to matter, if the evening has one. */
export function climbHour(area: Area, day: Day, from: Hour): Hour | undefined {
  return hours.find((hour) => hour > from && averageFee(area, day, hour) - averageFee(area, day, from) >= worthwhileSaving)
}

export function cheapestHour(area: Area, day: Day): Hour {
  return hours.reduce((best, hour) => (averageFee(area, day, hour) < averageFee(area, day, best) ? hour : best))
}

export function formatHour(hour: Hour): string {
  return `${hour - 12}pm`
}
