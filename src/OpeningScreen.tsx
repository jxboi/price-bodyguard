import { useState, type Ref } from 'react'
import { advice, nudgeOffer } from './advice'
import type { Area } from './areas'
import { AreaTag } from './AreaTag'
import { CrossFade } from './CrossFade'
import { DayPicker } from './DayPicker'
import { feeRange, formatRange, type Day, type Hour } from './fees'
import { ForwardIcon } from './ForwardIcon'
import { HoursAhead } from './HoursAhead'

type Props = {
  area: Area
  today: Day
  /** The hour it is now. */
  hour: Hour
  /** What is coming for the plan that is set, if there is one. */
  reminder?: string
  /** Where that plan is for, when it is not the area in use. */
  reminderArea?: Area
  /** The words that lead to adding the fee the user sees. */
  feeOffer: string
  areaButton: Ref<HTMLButtonElement>
  feeButton: Ref<HTMLButtonElement>
  planButton: Ref<HTMLButtonElement>
  /** Lies over the line about the plan, while there is one. */
  plansButton: Ref<HTMLButtonElement>
  onArea: () => void
  onAddFee: () => void
  onPlan: () => void
  onSeePlans: () => void
}

export function OpeningScreen(props: Props) {
  const { area, today, hour, reminder, reminderArea, feeOffer } = props
  const { areaButton, feeButton, planButton, plansButton, onArea, onAddFee, onPlan, onSeePlans } = props
  // Empty while the list shows today, so that it moves on when the day does.
  const [otherDay, setOtherDay] = useState<Day>()
  const day = otherDay ?? today

  return (
    <>
      <header className="top-bar">
        <button className="area" type="button" aria-label={`${area}. Change area`} ref={areaButton} onClick={onArea}>
          <PinIcon />
          <CrossFade text={area} />
        </button>
        <span className="chip">Sample prices</span>
      </header>

      <h1 className="fee-now">
        <span className="fee-now-label">Usual delivery fee right now</span>{' '}
        <span className="fee-now-range">
          <CrossFade text={formatRange(feeRange(area, today, hour))} />
        </span>
      </h1>
      <p className="advice">
        <CrossFade text={advice(area, today, hour)} />
      </p>

      <DayPicker day={day} onPick={(picked) => setOtherDay(picked === today ? undefined : picked)} />
      <HoursAhead area={area} day={day} />
      <button className="text-button add-fee" type="button" ref={feeButton} onClick={onAddFee}>
        <CrossFade text={feeOffer} />
      </button>

      <footer className="action">
        {/* The button lies over the words, so that they stay in place and fade when they change. */}
        <div className="action-label">
          <div className={reminderArea ? 'reminder-area' : 'reminder-area unneeded'} aria-hidden="true">
            <AreaTag area={reminderArea} />
          </div>
          <p aria-hidden={reminder !== undefined}>
            <CrossFade text={reminder ?? "Ordering later? I'll remind you in time."} />
          </p>
          <ForwardIcon />
          {reminder && (
            <button
              className="see-plans"
              type="button"
              aria-label={`${reminder} ${reminderArea ? `${reminderArea}. ` : ''}See your plans`}
              ref={plansButton}
              onClick={onSeePlans}
            />
          )}
        </div>
        <button className="main-button" type="button" ref={planButton} onClick={onPlan}>
          <CrossFade text={nudgeOffer(area, today, hour)} />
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
