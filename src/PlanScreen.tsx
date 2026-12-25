import { useId, useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'
import type { Area } from './areas'
import { AreaTag } from './AreaTag'
import { BackBar } from './BackBar'
import { clockDay, type ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { DayPicker } from './DayPicker'
import { feeRange, formatRange, isExpensive, type Day, type Hour } from './fees'
import { HourPicker } from './HourPicker'
import { activatePlan, cheaperNearby, cheaperOffer, formatPlan, nudgePromise, otherArea, pickUpOffer, type Plan } from './plan'

type Props = {
  /** The area in use, where a new plan is for. A plan that is changed keeps its own area. */
  area: Area
  time: ClockTime
  /** The plan to change. Without one, the screen sets a new plan. */
  planToChange?: Plan
  heading: Ref<HTMLHeadingElement>
  onBack: () => void
  onSet: (plan: Plan) => void
}

export function PlanScreen({ area, time, planToChange, heading, onBack, onSet }: Props) {
  // For a new plan, empty until the user picks a day, so that it starts on today.
  const [pickedDay, setPickedDay] = useState<Day | undefined>(planToChange?.day)
  const [hour, setHour] = useState<Hour>(planToChange?.hour ?? 19)
  const plan: Plan = { area: planToChange?.area ?? area, day: pickedDay ?? clockDay(time), hour }
  const areaTag = useId()
  const cheaperHour = cheaperNearby(plan)
  const expensive = isExpensive(plan.area, plan.day, plan.hour)
  const pickedHour = useRef<HTMLInputElement>(null)

  // The offer leaves once it is taken, so focus moves on to the time it picked,
  // which also has screen readers say it.
  const takeOffer = () => {
    if (cheaperHour === undefined) return
    flushSync(() => setHour(cheaperHour))
    pickedHour.current!.focus({ preventScroll: true })
  }

  return (
    <>
      <BackBar onBack={onBack}>
        <AreaTag id={areaTag} area={otherArea(plan, area)} />
      </BackBar>

      <h1 className="plan-heading" ref={heading} tabIndex={-1} aria-describedby={areaTag}>
        When are you ordering?
      </h1>

      <DayPicker day={plan.day} onPick={setPickedDay} />
      <HourPicker area={plan.area} day={plan.day} hour={plan.hour} picked={pickedHour} onPick={setHour} />

      {/* Both are always there, so that nothing moves when their words come or go. */}
      <button className="offer" type="button" inert={cheaperHour === undefined} onClick={takeOffer}>
        <CrossFade text={cheaperHour === undefined ? '' : cheaperOffer(plan, cheaperHour, time)} />
      </button>
      <p className={expensive ? 'pick-up' : 'pick-up unneeded'}>
        <CrossFade text={expensive ? pickUpOffer : ''} />
      </p>

      <footer className="action">
        <h2 className="plan-fee">
          <span className="plan-fee-label">
            <CrossFade text={`Usual fee, ${formatPlan(activatePlan(plan, time), time)}`} />
          </span>{' '}
          <span className="plan-fee-range">
            <CrossFade text={formatRange(feeRange(plan.area, plan.day, plan.hour))} />
          </span>
        </h2>
        <p className="promise">
          <CrossFade text={nudgePromise(plan, time)} />
        </p>
        <button className="main-button" type="button" onClick={() => onSet(plan)}>
          {planToChange ? (
            'Change plan'
          ) : (
            <>
              <BellIcon />
              Nudge me
            </>
          )}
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
