import { useEffect, useRef, useState } from 'react'
import { CrossFade } from './CrossFade'
import { formatRange, type FeeRange } from './fees'

/** As long as the bars take: --glide in src/styles.css. */
const duration = 250

/** How much of the space before "to" a passing fee may use, as a share of the letter size: 4 px of 48. */
const spareSpace = 1 / 12

const easeOut = (progress: number) => 1 - (1 - progress) ** 2

/**
 * A fee range that runs from its old dollars to its new ones, in step with the bars,
 * while "to" and the second fee slide straight to their new place. If it changes again
 * on the way, it carries on from what it shows.
 */
export function GlidingRange({ range }: { range: FeeRange }) {
  // With less motion the words only fade.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return <CrossFade text={formatRange(range)} />
  return <RunningRange {...range} />
}

/** What the price shows, and while it runs how wide the first fee's place is, in pixels. */
type Shown = FeeRange & { place?: number }

function RunningRange({ low, high }: FeeRange) {
  const [shown, setShown] = useState<Shown>({ low, high })
  const latest = useRef<Shown>(shown)
  const place = useRef<HTMLSpanElement>(null)

  // Fees differ in width, and "$10" is wider than "$11". So the first one's place glides from
  // its old width to its new one, or "to" and the second fee would hop at every dollar.
  useEffect(() => {
    const from = latest.current
    if (from.place === undefined && from.low === low && from.high === high) return
    const show = (next: Shown) => {
      latest.current = next
      setShown(next)
    }
    const oldPlace = place.current!.getBoundingClientRect().width
    const newPlace = widthOf(low, place.current!)
    // On the way a fee may use some of the space before "to", so that it keeps up with the
    // bars. Dollars too wide even for that are skipped. A place that gets narrower always
    // has room for the new fee, and one that gets wider for the old fee.
    const spare = parseFloat(getComputedStyle(place.current!).fontSize) * spareSpace
    const fallback = newPlace < oldPlace ? low : from.low
    const start = performance.now()
    const step = () => {
      const eased = easeOut(Math.min((performance.now() - start) / duration, 1))
      if (eased === 1) {
        show({ low, high })
        return
      }
      const between = (old: number, next: number) => old + (next - old) * eased
      const placeNow = between(oldPlace, newPlace)
      let dollars = Math.round(between(from.low, low))
      while (dollars !== fallback && widthOf(dollars, place.current!) > placeNow + spare) dollars += Math.sign(fallback - dollars)
      show({ low: dollars, high: Math.round(between(from.high, high)), place: placeNow })
      frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [low, high])

  const [first, ...rest] = formatRange(shown).split(' ')
  return (
    <>
      <span className="first-fee" ref={place} style={{ width: shown.place }}>
        {first}
      </span>
      {` ${rest.join(' ')}`}
    </>
  )
}

/** How wide a fee is in this place, in pixels. */
function widthOf(dollars: number, place: HTMLElement): number {
  const copy = document.createElement('span')
  copy.textContent = `$${dollars}`
  place.append(copy)
  const { width } = copy.getBoundingClientRect()
  copy.remove()
  return width
}
