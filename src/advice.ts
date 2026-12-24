import type { Area } from './areas'
import { averageFee, formatHour, hours, isExpensive, worthwhileSaving, type Day, type Hour } from './fees'
import { earlyHour } from './plan'

/** The next change in the evening's fee that is worth acting on, if there is one. */
type Change = { kind: 'drop' | 'climb'; hour: Hour }

function nextChange(area: Area, day: Day, now: Hour): Change | undefined {
  const fee = averageFee(area, day, now)
  const later = hours.filter((hour) => hour > now)

  const drop = later.find((hour) => fee - averageFee(area, day, hour) >= worthwhileSaving && !isExpensive(area, day, hour))
  if (drop) return { kind: 'drop', hour: drop }

  const climb = later.find((hour) => averageFee(area, day, hour) - fee >= worthwhileSaving)
  if (climb) return { kind: 'climb', hour: climb }
}

/** What to do about the fee right now, given the rest of the evening. */
export function advice(area: Area, day: Day, now: Hour): string {
  const change = nextChange(area, day, now)
  if (change?.kind === 'drop') return `Worth waiting. Drops around ${formatHour(change.hour)}.`
  if (change?.kind === 'climb') return `Good time to order. Climbs around ${formatHour(change.hour)}.`
  return 'Good time to order.'
}

/** The main button's words. Once the evening's nudge time has come, the next one is on another day. */
export function nudgeOffer(area: Area, day: Day, now: Hour): string {
  const canBeatClimb = now < earlyHour && nextChange(area, day, now)?.kind === 'climb'
  return canBeatClimb ? 'Nudge me before it climbs' : 'Nudge me next time'
}
