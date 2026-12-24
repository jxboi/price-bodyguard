import type { Area } from './areas'
import { clockDay, clockHour, isClockTime, isSameHour, type ClockTime } from './clock'
import { averageFee } from './fees'

/** A fee the user saw and added, in whole dollars. It never leaves this phone. */
export type SeenFee = { at: ClockTime; fee: number }

/** The dearest fee that can be added. The dearest sample range ends at $23. */
export const dearestFee = 30

export function isSeenFee({ at, fee }: Record<string, unknown>): boolean {
  return isClockTime(at) && Number.isInteger(fee) && (fee as number) >= 0 && (fee as number) <= dearestFee
}

/** The fee added in the hour it is now, if there is one. */
export function feeSeenNow(seen: SeenFee[], now: ClockTime): SeenFee | undefined {
  return seen.find(({ at }) => isSameHour(at, now))
}

/** Adds a fee. It takes the place of one added earlier in the same hour, so a slip is put right by adding again. */
export function addSeenFee(seen: SeenFee[], added: SeenFee): SeenFee[] {
  return [...removeFeeSeenNow(seen, added.at), added]
}

/** Takes back the fee added in the hour it is now. Those from other hours stay. */
export function removeFeeSeenNow(seen: SeenFee[], now: ClockTime): SeenFee[] {
  return seen.filter(({ at }) => !isSameHour(at, now))
}

/** Where the choice starts: the fee already added this hour, or the usual one. */
export function firstGuess(seen: SeenFee[], area: Area, now: ClockTime): number {
  return feeSeenNow(seen, now)?.fee ?? averageFee(area, clockDay(now), clockHour(now))
}

/** The opening screen's words that lead to adding a fee. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function addFeeOffer(seen: SeenFee[], now: ClockTime): string {
  const added = feeSeenNow(seen, now)
  return added ? `You saw $${added.fee}. Change it` : 'Add the fee you see'
}
