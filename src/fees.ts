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

/**
 * Average fees in dollars, copied from docs/first-slice.md. Invented numbers:
 * never present them as real Grab prices.
 */
const averageFees: Record<Day, Record<Hour, number>> = {
  Mon: { 16: 4, 17: 5, 18: 9, 19: 12, 20: 8, 21: 5, 22: 5 },
  Tue: { 16: 4, 17: 5, 18: 9, 19: 11, 20: 8, 21: 5, 22: 5 },
  Wed: { 16: 4, 17: 5, 18: 10, 19: 13, 20: 9, 21: 6, 22: 5 },
  Thu: { 16: 4, 17: 5, 18: 11, 19: 14, 20: 10, 21: 6, 22: 5 },
  Fri: { 16: 4, 17: 6, 18: 13, 19: 17, 20: 14, 21: 8, 22: 7 },
  Sat: { 16: 5, 17: 7, 18: 15, 19: 19, 20: 14, 21: 8, 22: 6 },
  Sun: { 16: 5, 17: 7, 18: 14, 19: 16, 20: 12, 21: 7, 22: 6 },
}

export function averageFee(day: Day, hour: Hour): number {
  return averageFees[day][hour]
}

/** The usual range is 80% to 120% of the average, in whole dollars. */
export function rangeAround(average: number): FeeRange {
  return { low: Math.round(average * 0.8), high: Math.round(average * 1.2) }
}

export function feeRange(day: Day, hour: Hour): FeeRange {
  return rangeAround(averageFees[day][hour])
}

export function formatRange({ low, high }: FeeRange): string {
  return `$${low} to $${high}`
}

/** An average of $10 or more counts as expensive. */
export function isExpensive(day: Day, hour: Hour): boolean {
  return averageFees[day][hour] >= 10
}

/** The least a better time must save, in dollars, for it to be worth mentioning. */
export const worthwhileSaving = 3

export function cheapestHour(day: Day): Hour {
  return hours.reduce((best, hour) => (averageFees[day][hour] < averageFees[day][best] ? hour : best))
}

export function formatHour(hour: Hour): string {
  return `${hour - 12}pm`
}
