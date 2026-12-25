import { useEffect, useState } from 'react'

export type Spot = { x: number; y: number }

/** As long as the slide, in milliseconds, so the whole screen can be used once it has stopped. */
const guardDuration = 300

/**
 * Lies under the finger for a moment after a tap moves to another screen, so that the
 * second tap of a double tap does not land on what has just slid in there. The rest of
 * the screen can be used at once, so a move can still be turned around halfway.
 */
export function TapGuard({ spot }: { spot?: Spot }) {
  const [over, setOver] = useState<Spot>()
  useEffect(() => {
    if (!spot) return
    const timer = setTimeout(() => setOver(spot), guardDuration)
    return () => clearTimeout(timer)
  }, [spot])

  if (!spot || over === spot) return
  return (
    <div
      className="tap-guard"
      style={{ left: spot.x, top: spot.y }}
      // A press here would otherwise take the focus away from the new screen.
      onMouseDown={(event) => event.preventDefault()}
    />
  )
}
