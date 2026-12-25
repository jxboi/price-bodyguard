import { useEffect, useRef, useState } from 'react'
import { CrossFade } from './CrossFade'
import { formatRange, type FeeRange } from './fees'

/** As long as the bars take: --glide in src/styles.css. */
const duration = 250

const easeOut = (progress: number) => 1 - (1 - progress) ** 3

/**
 * A fee range that runs from its old dollars to its new ones, in step with the bars.
 * If it changes again on the way, it carries on from the dollars it has reached.
 */
export function GlidingRange({ range }: { range: FeeRange }) {
  // With less motion the words only fade.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return <CrossFade text={formatRange(range)} />
  return <RunningRange {...range} />
}

function RunningRange({ low, high }: FeeRange) {
  const [shown, setShown] = useState<FeeRange>({ low, high })
  const reached = useRef<FeeRange>({ low, high })

  useEffect(() => {
    const from = reached.current
    if (from.low === low && from.high === high) return
    const start = performance.now()
    const step = () => {
      const eased = easeOut(Math.min((performance.now() - start) / duration, 1))
      reached.current = { low: from.low + (low - from.low) * eased, high: from.high + (high - from.high) * eased }
      setShown({ low: Math.round(reached.current.low), high: Math.round(reached.current.high) })
      if (eased < 1) frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [low, high])

  return formatRange(shown)
}
