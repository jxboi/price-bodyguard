import { useId, type Ref } from 'react'
import { averageFee, formatHour, isExpensive, type Day, type Hour } from './fees'
import { mealHours } from './plan'

/** The average fee, in dollars, that would fill the whole chart. The dearest is $19. */
const chartMax = 21

type Props = {
  day: Day
  hour: Hour
  /** The control of the picked hour. */
  picked: Ref<HTMLInputElement>
  onPick: (hour: Hour) => void
}

/** The evening's fees as a bar for each hour. Tapping a bar picks that hour. */
export function HourPicker({ day, hour, picked, onPick }: Props) {
  const group = useId()

  return (
    <fieldset className="hour-picker" aria-label="Time">
      {mealHours.map((option) => (
        <label className="hour-option" key={option}>
          <input
            type="radio"
            name={group}
            ref={option === hour ? picked : undefined}
            checked={option === hour}
            onChange={() => onPick(option)}
          />
          <span className="fee-column" aria-hidden="true">
            <span
              className={isExpensive(day, option) ? 'fee-bar expensive' : 'fee-bar'}
              style={{ height: `${(averageFee(day, option) / chartMax) * 100}%` }}
            />
          </span>
          <span className="hour-name">{formatHour(option)}</span>
        </label>
      ))}
    </fieldset>
  )
}
