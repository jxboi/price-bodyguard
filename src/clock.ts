import { dayNames, days, formatHour, hours, type Day, type Hour } from './fees'

/**
 * The simulated time, in minutes since Monday midnight. It only ever grows, so a
 * later time is always a bigger number, into the next week too.
 */
export type ClockTime = number

const minutesPerHour = 60
export const minutesPerDay = 24 * minutesPerHour
const minutesPerWeek = 7 * minutesPerDay

const firstHour = hours[0]
const lastHour = hours[hours.length - 1]

/** Thursday 24 December, 4pm. */
export const clockStart: ClockTime = days.indexOf('Thu') * minutesPerDay + 16 * minutesPerHour

export function clockDay(time: ClockTime): Day {
  return days[Math.floor(time / minutesPerDay) % days.length]
}

/** The hour the time falls in, so 5:15pm is still in the 5pm hour. */
export function clockHour(time: ClockTime): Hour {
  return Math.floor((time % minutesPerDay) / minutesPerHour) as Hour
}

/** Whether two times are on the same date, not just the same weekday. */
export function isSameDate(a: ClockTime, b: ClockTime): boolean {
  return Math.floor(a / minutesPerDay) === Math.floor(b / minutesPerDay)
}

/** Whether two times are in the same hour of the same date. */
export function isSameHour(a: ClockTime, b: ClockTime): boolean {
  return Math.floor(a / minutesPerHour) === Math.floor(b / minutesPerHour)
}

/** Whether a value read from outside the app is a time the clock can show. */
export function isClockTime(value: unknown): value is ClockTime {
  return Number.isInteger(value) && (value as number) >= clockStart && hours.includes(clockHour(value as number))
}

/** There are no sample prices from 11pm to 4pm, so the clock jumps over those hours. */
function skipNight(time: ClockTime): ClockTime {
  if (clockHour(time) <= lastHour) return time
  return (Math.floor(time / minutesPerDay) + 1) * minutesPerDay + firstHour * minutesPerHour
}

export function skipQuarter(time: ClockTime): ClockTime {
  return skipNight(time + 15)
}

/** The next full hour, so no hour that a nudge could come at is jumped over. */
export function skipToNextHour(time: ClockTime): ClockTime {
  return skipNight((Math.floor(time / minutesPerHour) + 1) * minutesPerHour)
}

/** The first time after now that it is this hour on this day. */
export function nextTimeAt(now: ClockTime, day: Day, hour: Hour): ClockTime {
  const week = Math.floor(now / minutesPerWeek) * minutesPerWeek
  const time = week + days.indexOf(day) * minutesPerDay + hour * minutesPerHour
  return time > now ? time : time + minutesPerWeek
}

/** That hour on the same date as the time given. */
export function laterThatDay(time: ClockTime, hour: number): ClockTime {
  return Math.floor(time / minutesPerDay) * minutesPerDay + hour * minutesPerHour
}

/** The time as a phone's clock shows it: "5:00" or "5:15". */
export function clockFace(time: ClockTime): string {
  return `${clockHour(time) - 12}:${String(time % minutesPerHour).padStart(2, '0')}`
}

/** "Thursday 24 December". */
export function formatDate(time: ClockTime): string {
  // The clock counts from the Monday of that week, 21 December 2026.
  const date = new Date(Date.UTC(2026, 11, 21, 0, time))
  const month = date.toLocaleDateString('en-SG', { month: 'long', timeZone: 'UTC' })
  return `${dayNames[clockDay(time)]} ${date.getUTCDate()} ${month}`
}

/** "5pm" or "5:15pm". */
export function formatTime(time: ClockTime): string {
  return time % minutesPerHour === 0 ? formatHour(clockHour(time)) : `${clockFace(time)}pm`
}

export function formatDayAndTime(time: ClockTime): string {
  return `${dayNames[clockDay(time)]} ${formatTime(time)}`
}
