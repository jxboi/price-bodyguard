import type { Day } from './fees'

/** Where the food is delivered. In the order the user sees them. */
export const areas = ['Bedok', 'Jurong East', 'Orchard', 'Punggol', 'Tampines'] as const

export type Area = (typeof areas)[number]

/** Where the app starts, until the user chooses. */
export const firstArea: Area = 'Tampines'

/** The average fee for each hour from 4pm to 10pm. */
type Evening = [number, number, number, number, number, number, number]

/**
 * Average fees in dollars, copied from docs/first-slice.md for Tampines and from
 * docs/areas.md for the others. Invented numbers: never present them as real
 * Grab prices.
 */
export const sampleFees: Record<Area, Record<Day, Evening>> = {
  Bedok: {
    Mon: [3, 4, 7, 10, 7, 4, 4],
    Tue: [3, 4, 7, 9, 6, 4, 4],
    Wed: [3, 4, 8, 11, 7, 5, 4],
    Thu: [3, 4, 9, 12, 8, 5, 4],
    Fri: [4, 5, 11, 14, 11, 7, 5],
    Sat: [4, 6, 12, 15, 12, 7, 5],
    Sun: [4, 6, 11, 13, 10, 6, 5],
  },
  'Jurong East': {
    Mon: [4, 5, 10, 13, 10, 6, 5],
    Tue: [4, 5, 10, 12, 9, 6, 5],
    Wed: [4, 5, 11, 14, 10, 6, 5],
    Thu: [4, 6, 12, 15, 12, 7, 5],
    Fri: [5, 7, 14, 18, 16, 9, 7],
    Sat: [5, 7, 15, 18, 16, 9, 7],
    Sun: [5, 7, 15, 17, 13, 8, 6],
  },
  Orchard: {
    Mon: [5, 7, 12, 15, 11, 7, 6],
    Tue: [5, 7, 12, 14, 11, 7, 6],
    Wed: [5, 7, 13, 16, 12, 8, 6],
    Thu: [5, 7, 14, 17, 13, 8, 6],
    Fri: [6, 8, 16, 19, 17, 11, 8],
    Sat: [7, 8, 17, 19, 17, 11, 8],
    Sun: [6, 8, 15, 18, 14, 8, 7],
  },
  Punggol: {
    Mon: [3, 4, 5, 10, 9, 6, 4],
    Tue: [3, 4, 5, 9, 8, 5, 4],
    Wed: [3, 4, 5, 10, 9, 6, 4],
    Thu: [3, 4, 5, 11, 10, 6, 4],
    Fri: [4, 5, 9, 14, 13, 8, 5],
    Sat: [4, 5, 10, 16, 14, 8, 6],
    Sun: [4, 5, 9, 13, 11, 7, 5],
  },
  Tampines: {
    Mon: [4, 5, 9, 12, 8, 5, 5],
    Tue: [4, 5, 9, 11, 8, 5, 5],
    Wed: [4, 5, 10, 13, 9, 6, 5],
    Thu: [4, 5, 11, 14, 10, 6, 5],
    Fri: [4, 6, 13, 17, 14, 8, 7],
    Sat: [5, 7, 15, 19, 14, 8, 6],
    Sun: [5, 7, 14, 16, 12, 7, 6],
  },
}
