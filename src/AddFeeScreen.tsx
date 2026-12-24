import { useState, type CSSProperties, type Ref } from 'react'
import { BackBar } from './BackBar'
import { clockDay, clockHour, type ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange, isExpensive } from './fees'
import { dearestFee, feeSeenNow, firstGuess, type SeenFee } from './shared'

type Props = {
  time: ClockTime
  seen: SeenFee[]
  heading: Ref<HTMLHeadingElement>
  onBack: () => void
  onAdd: (fee: number) => void
  onRemove: () => void
}

/** Adds the fee the user sees right now, or changes or removes the one added this hour. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function AddFeeScreen({ time, seen, heading, onBack, onAdd, onRemove }: Props) {
  // Empty until the user moves it, so that it starts from the hour it is now.
  const [picked, setPicked] = useState<number>()
  // Under a finger the marker and the number keep up with it. Any other change glides.
  const [dragging, setDragging] = useState(false)
  const fee = picked ?? firstGuess(seen, time)
  // Only for a fee that was there from the start, so that saving the first one does not
  // bring the button up on a screen that is leaving.
  const [isChanging] = useState(() => feeSeenNow(seen, time) !== undefined)
  const canRemove = isChanging && feeSeenNow(seen, time) !== undefined
  const day = clockDay(time)
  const hour = clockHour(time)
  const usual = feeRange(day, hour)
  const step = (by: number) => setPicked(Math.min(dearestFee, Math.max(0, fee + by)))
  const place = { '--fee': fee / dearestFee, '--low': usual.low / dearestFee, '--high': usual.high / dearestFee }

  return (
    <>
      <BackBar onBack={onBack} />

      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        What fee do you see?
      </h1>

      <div className={dragging ? 'fee-seen dragging' : 'fee-seen'} style={place as CSSProperties}>
        <div className="fee-seen-row">
          <output className="fee-seen-number">
            <CrossFade text={`$${fee}`} />
          </output>
          <button className="fee-step" type="button" aria-label="$1 less" aria-disabled={fee === 0} onClick={() => step(-1)}>
            <StepIcon />
          </button>
          <button
            className="fee-step"
            type="button"
            aria-label="$1 more"
            aria-disabled={fee === dearestFee}
            onClick={() => step(1)}
          >
            <StepIcon plus />
          </button>
        </div>
        <div className="fee-slider">
          <input
            type="range"
            min={0}
            max={dearestFee}
            value={fee}
            aria-label="Fee you see"
            aria-valuetext={`$${fee}`}
            onChange={(event) => setPicked(Number(event.target.value))}
            onPointerMove={(event) => setDragging(event.buttons > 0)}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
          />
          <span className="fee-track" aria-hidden="true">
            <span className={isExpensive(day, hour) ? 'usual-bar expensive' : 'usual-bar'} />
            <span className="fee-marker" />
          </span>
        </div>
        <p className="usual-fee">
          <CrossFade text={`Usual fee right now, ${formatRange(usual)}`} />
        </p>
        <button className="text-button remove-fee" type="button" inert={!canRemove} onClick={onRemove}>
          <span>Remove fee</span>
        </button>
      </div>

      <footer className="action">
        <p className="kept-here">It stays on this phone.</p>
        <button className="main-button" type="button" onClick={() => onAdd(fee)}>
          Save fee
        </button>
      </footer>
    </>
  )
}

function StepIcon({ plus = false }: { plus?: boolean }) {
  return (
    <svg className="step-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d={plus ? 'M2 8h12M8 2v12' : 'M2 8h12'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
