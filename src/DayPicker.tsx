import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { dayNames, days, type Day } from './fees'

/** How far the marker reaches past the day's name on each side. */
const markerPadding = 10

export function DayPicker({ day, onPick }: { day: Day; onPick: (day: Day) => void }) {
  const group = useId()
  const row = useRef<HTMLFieldSetElement>(null)
  const selectedName = useRef<HTMLSpanElement>(null)
  const [marker, setMarker] = useState<{ left: number; width: number }>()

  // The names differ in width, so the marker is placed by measuring the
  // selected one, and again whenever the screen or the font changes size.
  useLayoutEffect(() => {
    const place = () => {
      const name = selectedName.current!.getBoundingClientRect()
      const left = name.left - row.current!.getBoundingClientRect().left
      setMarker({ left: left - markerPadding, width: name.width + 2 * markerPadding })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(row.current!)
    observer.observe(selectedName.current!)
    return () => observer.disconnect()
  }, [day])

  return (
    <fieldset className="day-picker" aria-label="Day" ref={row}>
      {days.map((option) => (
        <label className="day" key={option}>
          <input
            type="radio"
            name={group}
            aria-label={dayNames[option]}
            checked={option === day}
            onChange={() => onPick(option)}
          />
          <span ref={option === day ? selectedName : undefined}>{option}</span>
        </label>
      ))}
      {marker && (
        <span
          className="day-marker-layer"
          aria-hidden="true"
          style={{ '--marker-left': `${marker.left}px`, '--marker-width': `${marker.width}px` } as CSSProperties}
        >
          <span className="day-marker" />
          {/* The names again in the light colour, showing only where the marker is. */}
          <span className="day-names-on-marker">
            {days.map((option) => (
              <span className="day" data-name={option} key={option} />
            ))}
          </span>
        </span>
      )}
    </fieldset>
  )
}
