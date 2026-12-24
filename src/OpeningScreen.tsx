import { useState, type Ref } from 'react'
import { DayPicker } from './DayPicker'
import { feeRange, formatRange, type Day, type Hour } from './fees'
import { HoursAhead } from './HoursAhead'

// The simulated clock starts here. The test-clock feature makes it move.
const now: { day: Day; hour: Hour } = { day: 'Thu', hour: 16 }

type Props = {
  planButton: Ref<HTMLButtonElement>
  onPlan: () => void
}

export function OpeningScreen({ planButton, onPlan }: Props) {
  const [day, setDay] = useState(now.day)

  return (
    <>
      <header className="top-bar">
        <span className="area">
          <PinIcon />
          Tampines
        </span>
        <span className="chip">Sample prices</span>
      </header>

      <h1 className="fee-now">
        <span className="fee-now-label">Usual delivery fee right now</span>{' '}
        <span className="fee-now-range">{formatRange(feeRange(now.day, now.hour))}</span>
      </h1>
      <p className="advice">Good time to order. Climbs around 6pm.</p>

      <DayPicker day={day} onPick={setDay} />
      <HoursAhead day={day} />

      <footer className="action">
        <p className="action-label">Eating later? I'll remind you in time.</p>
        <button className="main-button" type="button" ref={planButton} onClick={onPlan}>
          Nudge me before it climbs
        </button>
      </footer>
    </>
  )
}

function PinIcon() {
  return (
    <svg className="pin" viewBox="0 0 14 17" aria-hidden="true">
      <path
        d="M7 16C7 16 13 11 13 6.9A6 6 0 0 0 1 6.9C1 11 7 16 7 16Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="7" cy="6.9" r="2.2" fill="currentColor" />
    </svg>
  )
}
