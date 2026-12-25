import type { Area } from './areas'
import { clockDay, clockHour, isClockTime, isSameHour, type ClockTime } from './clock'
import { averageFee } from './fees'

/** A fee the user saw and added, in whole dollars, and the area it was for. It never leaves this phone. */
export type SeenFee = { area: Area; at: ClockTime; fee: number }

/** The dearest fee that can be added. The dearest sample range ends at $23. */
export const dearestFee = 30

/** Whether a time and a fee read from outside the app could have been added. */
export function isSeenFee({ at, fee }: Record<string, unknown>): boolean {
  return isClockTime(at) && Number.isInteger(fee) && (fee as number) >= 0 && (fee as number) <= dearestFee
}

const isFrom = (fee: SeenFee, area: Area, now: ClockTime) => fee.area === area && isSameHour(fee.at, now)

/** The fee added for this area in the hour it is now, if there is one. */
export function feeSeenNow(seen: SeenFee[], area: Area, now: ClockTime): SeenFee | undefined {
  return seen.find((fee) => isFrom(fee, area, now))
}

/** Adds a fee. It takes the place of one added earlier in the same hour and area, so a slip is put right by adding again. */
export function addSeenFee(seen: SeenFee[], added: SeenFee): SeenFee[] {
  return [...removeFeeSeenNow(seen, added.area, added.at), added]
}

/** Takes back the fee added for this area in the hour it is now. Those from other hours and areas stay. */
export function removeFeeSeenNow(seen: SeenFee[], area: Area, now: ClockTime): SeenFee[] {
  return seen.filter((fee) => !isFrom(fee, area, now))
}

/** Where the choice starts: the fee already added this hour, or the usual one. */
export function firstGuess(seen: SeenFee[], area: Area, now: ClockTime): number {
  return feeSeenNow(seen, area, now)?.fee ?? averageFee(area, clockDay(now), clockHour(now))
}

/** The opening screen's words that lead to adding a fee. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function addFeeOffer(seen: SeenFee[], area: Area, now: ClockTime): string {
  const added = feeSeenNow(seen, area, now)
  return added ? `You saw $${added.fee}. Change it` : 'Add the fee you see'
}
