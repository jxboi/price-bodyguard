import { clockDay, formatDayAndTime, formatTime, skipQuarter, skipToNextHour, type ClockTime } from './clock'

type Props = {
  time: ClockTime
  onSkip: (time: ClockTime) => void
  onStartOver: () => void
}

/** Moves the simulated clock. It is for trying the app out and is not part of it. */
export function TestClock({ time, onSkip, onStartOver }: Props) {
  const nextHour = skipToNextHour(time)
  const isNextDay = clockDay(nextHour) !== clockDay(time)

  return (
    <aside className="test-clock" aria-label="Test control">
      <p className="test-clock-label">Test control</p>
      <p className="test-clock-time" role="status">
        {formatDayAndTime(time)}
      </p>
      <div className="test-clock-buttons">
        <button type="button" onClick={() => onSkip(skipQuarter(time))}>
          Skip 15 min
        </button>
        <button type="button" onClick={() => onSkip(nextHour)}>
          Skip to {isNextDay && `${clockDay(nextHour)} `}
          {formatTime(nextHour)}
        </button>
        <button type="button" onClick={onStartOver}>
          Start over
        </button>
      </div>
    </aside>
  )
}
