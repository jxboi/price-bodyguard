import { useState, type Ref } from 'react'
import { advice, nudgeOffer } from './advice'
import { CrossFade } from './CrossFade'
import { DayPicker } from './DayPicker'
import { feeRange, formatRange, type Day, type Hour } from './fees'
import { HoursAhead } from './HoursAhead'

type Props = {
  today: Day
  /** The hour it is now. */
  hour: Hour
  /** What is coming for the plan that is set, if there is one. */
  reminder?: string
  planButton: Ref<HTMLButtonElement>
  onPlan: () => void
}

export function OpeningScreen({ today, hour, reminder, planButton, onPlan }: Props) {
  // Empty while the list shows today, so that it moves on when the day does.
  const [otherDay, setOtherDay] = useState<Day>()
  const day = otherDay ?? today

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
        <span className="fee-now-range">
          <CrossFade text={formatRange(feeRange(today, hour))} />
        </span>
      </h1>
      <p className="advice">
        <CrossFade text={advice(today, hour)} />
      </p>

      <DayPicker day={day} onPick={(picked) => setOtherDay(picked === today ? undefined : picked)} />
      <HoursAhead day={day} />

      <footer className="action">
        <p className="action-label">
          <CrossFade text={reminder ?? "Eating later? I'll remind you in time."} />
        </p>
        <button className="main-button" type="button" ref={planButton} onClick={onPlan}>
          <CrossFade text={nudgeOffer(today, hour)} />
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
