import { firstArea } from './areas'
import { clockDay, clockHour } from './clock'
import { averageFee, type Day, type Hour } from './fees'
import type { SeenFee } from './shared'

/**
 * How far each fee the user saw moves the usual one: a third of the way from
 * where it was. Why a third, and what it showed, is in docs/decisions.md.
 */
export const pull = 1 / 3

/**
 * The usual fee for a day and hour, in dollars, if the fees the user added
 * shaped it. It starts at the sample price and takes one step for each fee seen
 * then, oldest first, so the latest counts most. Fees from other days and hours
 * don't count. Fees do not say yet which area they are from, so all count as the
 * first one's.
 *
 * This is a trial. No screen uses it: the app still shows the sample prices.
 */
export function usualFeeWith(seen: SeenFee[], day: Day, hour: Hour, step = pull): number {
  return seen
    .filter(({ at }) => clockDay(at) === day && clockHour(at) === hour)
    .sort((a, b) => a.at - b.at)
    .reduce((usual, { fee }) => usual + (fee - usual) * step, averageFee(firstArea, day, hour))
}
