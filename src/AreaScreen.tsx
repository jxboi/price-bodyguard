import type { Ref } from 'react'
import { areas, type Area } from './areas'
import { BackBar } from './BackBar'
import { clockDay, clockHour, type ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange } from './fees'

type Props = {
  area: Area
  time: ClockTime
  heading: Ref<HTMLHeadingElement>
  onBack: () => void
  onPick: (area: Area) => void
}

/** The areas to choose from, each with its usual fee right now. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function AreaScreen({ area, time, heading, onBack, onPick }: Props) {
  return (
    <>
      <BackBar onBack={onBack} />
      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        Where are you eating?
      </h1>
      <ul className="areas" role="list" aria-label="Usual delivery fee right now, by area">
        {areas.map((option) => (
          <li key={option}>
            <button
              className="area-option"
              type="button"
              aria-current={option === area ? 'true' : undefined}
              onClick={() => onPick(option)}
            >
              <span className="area-name" data-name={option}>
                <span>{option}</span>
              </span>
              <CheckIcon />
              <span className="area-range">
                <CrossFade text={formatRange(feeRange(option, clockDay(time), clockHour(time)))} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function CheckIcon() {
  return (
    <svg className="check-icon" viewBox="0 0 14 11" aria-hidden="true">
      <path
        d="m1 5.5 4 4 8-8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
