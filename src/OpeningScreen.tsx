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
  /** Lies over the line about the plan, while there is one. */
  plansButton: Ref<HTMLButtonElement>
  onPlan: () => void
  onSeePlans: () => void
}

export function OpeningScreen({ today, hour, reminder, planButton, plansButton, onPlan, onSeePlans }: Props) {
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
        {/* The button lies over the words, so that they stay in place and fade when they change. */}
        <div className="action-label">
          <p aria-hidden={reminder !== undefined}>
            <CrossFade text={reminder ?? "Eating later? I'll remind you in time."} />
          </p>
          <ForwardIcon />
          {reminder && (
            <button
              className="see-plans"
              type="button"
              aria-label={`${reminder} See your plans`}
              ref={plansButton}
              onClick={onSeePlans}
            />
          )}
        </div>
        <button className="main-button" type="button" ref={planButton} onClick={onPlan}>
          <CrossFade text={nudgeOffer(today, hour)} />
        </button>
      </footer>
    </>
  )
}

function ForwardIcon() {
  return (
    <svg className="forward-icon" viewBox="0 0 8 14" aria-hidden="true">
      <path
        d="m1 1 6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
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
