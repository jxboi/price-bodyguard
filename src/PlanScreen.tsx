import { useState, type Ref } from 'react'
import { CrossFade } from './CrossFade'
import { DayPicker } from './DayPicker'
import { feeRange, formatRange, type Day, type Hour } from './fees'
import { HourPicker } from './HourPicker'
import { formatPlan, nudgePromise, type Plan } from './plan'

type Props = {
  today: Day
  heading: Ref<HTMLHeadingElement>
  onBack: () => void
}

export function PlanScreen({ today, heading, onBack }: Props) {
  // Empty until the user picks a day, so that the plan starts on today.
  const [pickedDay, setPickedDay] = useState<Day>()
  const [hour, setHour] = useState<Hour>(19)
  const plan: Plan = { day: pickedDay ?? today, hour }

  return (
    <>
      <header className="top-bar">
        <button className="back" type="button" aria-label="Back" onClick={onBack}>
          <BackIcon />
        </button>
        <span className="chip">Sample prices</span>
      </header>

      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        When are you eating?
      </h1>

      <DayPicker day={plan.day} onPick={setPickedDay} />
      <HourPicker day={plan.day} hour={plan.hour} onPick={setHour} />

      <footer className="action">
        <h2 className="plan-fee">
          <span className="plan-fee-label">
            <CrossFade text={`Usual fee, ${formatPlan(plan)}`} />
          </span>{' '}
          <span className="plan-fee-range">
            <CrossFade text={formatRange(feeRange(plan.day, plan.hour))} />
          </span>
        </h2>
        <p className="promise">
          <CrossFade text={nudgePromise(plan)} />
        </p>
        {/* Nothing nudges yet, so this only returns to the opening screen. The nudge
            feature makes it set the plan. */}
        <button className="main-button" type="button" onClick={onBack}>
          <BellIcon />
          Nudge me
        </button>
      </footer>
    </>
  )
}

function BellIcon() {
  return (
    <svg className="bell" viewBox="0 0 18 20" aria-hidden="true">
      <path
        d="M1.5 14.5c1.3-1.4 1.9-3 1.9-5.4V7.4a5.6 5.6 0 0 1 11.2 0v1.7c0 2.4.6 4 1.9 5.4ZM7 17.6c1.1 1.1 2.9 1.1 4 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function BackIcon() {
  return (
    <svg className="back-icon" viewBox="0 0 12 20" aria-hidden="true">
      <path
        d="M10 2 2 10l8 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
