import { useEffect, useRef, useState } from 'react'
import { CrossFade } from './CrossFade'
import { formatRange, type FeeRange } from './fees'

/** As long as the bars take: --glide in src/styles.css. */
const duration = 250

const easeOut = (progress: number) => 1 - (1 - progress) ** 2

/**
 * A fee range that runs from its old dollars to its new ones, in step with the bars,
 * while "to" and the second fee slide straight to their new place.
 * If it changes again on the way, it carries on from the dollars it has reached.
 */
export function GlidingRange({ range }: { range: FeeRange }) {
  // With less motion the words only fade.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return <CrossFade text={formatRange(range)} />
  return <RunningRange {...range} />
}

/** What the price shows. The rest only while it runs. */
type Shown = FeeRange & {
  /** How wide the first fee's place is, in pixels, which is where "to" stands. */
  place?: number
  /** How much the first fee is narrowed to stay in its place. */
  squeeze?: number
}

function RunningRange({ low, high }: FeeRange) {
  const [shown, setShown] = useState<Shown>({ low, high })
  const reached = useRef<FeeRange>({ low, high })
  const place = useRef<HTMLSpanElement>(null)

  // Fees differ in width, and "$10" is wider than "$11". So the first one's place glides from
  // its old width to its new one, or "to" and the second fee would hop at every dollar.
  useEffect(() => {
    const from = reached.current
    if (from.low === low && from.high === high) return
    const oldPlace = place.current!.getBoundingClientRect().width
    const newPlace = widthOf(low, place.current!)
    const start = performance.now()
    const step = () => {
      const eased = easeOut(Math.min((performance.now() - start) / duration, 1))
      const between = (old: number, next: number) => old + (next - old) * eased
      reached.current = { low: between(from.low, low), high: between(from.high, high) }
      if (eased === 1) {
        setShown({ low, high })
        return
      }
      const lowNow = Math.round(reached.current.low)
      const placeNow = between(oldPlace, newPlace)
      setShown({
        low: lowNow,
        high: Math.round(reached.current.high),
        place: placeNow,
        squeeze: Math.min(placeNow / widthOf(lowNow, place.current!), 1),
      })
      frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [low, high])

  const [first, ...rest] = formatRange(shown).split(' ')
  return (
    <>
      <span className="first-fee" ref={place} style={{ width: shown.place }}>
        <span style={{ scale: shown.squeeze && `${shown.squeeze} 1` }}>{first}</span>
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
