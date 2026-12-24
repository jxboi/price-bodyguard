import { averageFee, formatHour, hours, isExpensive, worthwhileSaving, type Day, type Hour } from './fees'

/** What to do about the fee right now, given the rest of the evening. */
export function advice(day: Day, now: Hour): string {
  const fee = averageFee(day, now)
  const later = hours.filter((hour) => hour > now)

  const drop = later.find((hour) => fee - averageFee(day, hour) >= worthwhileSaving && !isExpensive(day, hour))
  if (drop) return `Worth waiting. Drops around ${formatHour(drop)}.`

  const climb = later.find((hour) => averageFee(day, hour) - fee >= worthwhileSaving)
  if (climb) return `Good time to order. Climbs around ${formatHour(climb)}.`

  return 'Good time to order.'
}
