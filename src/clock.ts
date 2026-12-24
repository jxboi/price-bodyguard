import { dayNames, days, formatHour, hours, type Day, type Hour } from './fees'

/**
 * The simulated time, in minutes since Monday midnight. It only ever grows, so a
 * later time is always a bigger number, into the next week too.
 */
export type ClockTime = number

const minutesPerHour = 60
const minutesPerDay = 24 * minutesPerHour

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

/** "5pm" or "5:15pm". */
export function formatTime(time: ClockTime): string {
  const minutes = time % minutesPerHour
  const hour = clockHour(time)
  return minutes === 0 ? formatHour(hour) : `${hour - 12}:${minutes}pm`
}

export function formatDayAndTime(time: ClockTime): string {
  return `${dayNames[clockDay(time)]} ${formatTime(time)}`
}
