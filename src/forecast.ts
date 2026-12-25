import type { Area } from './areas'
import { clockDay, clockHour } from './clock'
import { averageFee, type Day, type Hour } from './fees'
import type { SeenFee } from './shared'

/**
 * How far each fee the user saw moves the usual one: a third of the way from
 * where it was. Why a third, and what it showed, is in docs/decisions.md.
 */
export const pull = 1 / 3

/**
 * The usual fee for an area, day and hour, in dollars, if the fees the user added
 * shaped it. It starts at the sample price and takes one step for each fee seen
 * there and then, oldest first, so the latest counts most. Fees from other areas,
 * days and hours don't count.
 *
 * This is a trial. No screen uses it: the app still shows the sample prices.
 */
export function usualFeeWith(seen: SeenFee[], area: Area, day: Day, hour: Hour, step = pull): number {
  return seen
    .filter((fee) => fee.area === area && clockDay(fee.at) === day && clockHour(fee.at) === hour)
    .sort((a, b) => a.at - b.at)
    .reduce((usual, { fee }) => usual + (fee - usual) * step, averageFee(area, day, hour))
}
