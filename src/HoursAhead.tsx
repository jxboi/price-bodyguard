import type { Area } from './areas'
import { CrossFade } from './CrossFade'
import { cheapestHour, dayNames, feeRange, formatHour, formatRange, hours, isExpensive, type Day } from './fees'

/** The dollar value at the right end of every track. The dearest range ends at $23. */
const scaleMax = 24

const percent = (dollars: number) => `${(dollars / scaleMax) * 100}%`

export function HoursAhead({ area, day }: { area: Area; day: Day }) {
  const cheapest = cheapestHour(area, day)

  return (
    // Safari stops announcing a list once its bullets are hidden, unless it has the role.
    <ol className="hours" role="list" aria-label={`Usual delivery fee by hour, ${dayNames[day]}`}>
      {hours.map((hour) => {
        const range = feeRange(area, day, hour)
        return (
          <li className="hour" key={hour}>
            <span className={hour === cheapest ? 'hour-time cheapest' : 'hour-time'}>{formatHour(hour)}</span>
            <span className="hour-track" aria-hidden="true">
              <span
                className={isExpensive(area, day, hour) ? 'hour-bar expensive' : 'hour-bar'}
                style={{ left: percent(range.low), width: percent(range.high - range.low) }}
              />
            </span>
            <span className="hour-range">
              <CrossFade text={formatRange(range)} />
            </span>
          </li>
        )
      })}
    </ol>
  )
}
