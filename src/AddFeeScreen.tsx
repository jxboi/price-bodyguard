import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type Ref } from 'react'
import { flushSync } from 'react-dom'
import type { Area } from './areas'
import { BackBar } from './BackBar'
import { clockDay, clockHour, type ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange, isExpensive } from './fees'
import { dearestFee, feeSeenNow, firstGuess, type SeenFee } from './shared'

type Props = {
  area: Area
  time: ClockTime
  seen: SeenFee[]
  heading: Ref<HTMLHeadingElement>
  onBack: () => void
  onAdd: (fee: number) => void
  onRemove: () => void
}

/** Adds the fee the user sees right now, or changes or removes the one added this hour. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function AddFeeScreen({ area, time, seen, heading, onBack, onAdd, onRemove }: Props) {
  // Empty until the user moves it, so that it starts from the hour it is now.
  const [picked, setPicked] = useState<number>()
  // Where a finger holds the marker, between two dollars too. Let go, it glides to the nearest.
  const [held, setHeld] = useState<number>()
  const isHeld = held !== undefined
  // Once the finger moves, the number keeps up with it. Any other change fades.
  const [dragging, setDragging] = useState(false)
  const marker = useRef<HTMLSpanElement>(null)
  // The marker's way to a finger that landed away from it, and whether it still has to set out.
  const catchUp = useRef<Animation>(undefined)
  const isLanding = useRef(false)
  // Where the slider was pressed, and what was picked until then.
  const pressed = useRef<{ x: number; y: number; picked?: number }>(undefined)
  const fee = picked ?? firstGuess(seen, area, time)
  // Only for a fee that was there from the start, so that saving the first one does not
  // bring the button up on a screen that is leaving.
  const [isChanging] = useState(() => feeSeenNow(seen, area, time) !== undefined)
  const canRemove = isChanging && feeSeenNow(seen, area, time) !== undefined
  const day = clockDay(time)
  const hour = clockHour(time)
  const usual = feeRange(area, day, hour)
  const step = (by: number) => setPicked(Math.min(dearestFee, Math.max(0, fee + by)))
  const place = { '--fee': (held ?? fee) / dearestFee, '--low': usual.low / dearestFee, '--high': usual.high / dearestFee }

  /** Changes where the marker is held. It glides there from where it is now, while the finger may already move on. */
  const glideToFinger = (update: () => void) => {
    const left = () => marker.current!.getBoundingClientRect().left
    const from = left()
    flushSync(update)
    catchUp.current?.cancel()
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    catchUp.current = marker.current!.animate([{ translate: `${from - left()}px` }, { translate: '0' }], {
      duration: 250,
      easing: 'ease-out',
    })
  }
  const press = (event: PointerEvent<HTMLInputElement>) => {
    isLanding.current = true
    pressed.current = { x: event.clientX, y: event.clientY, picked }
    glideToFinger(() => setHeld(fee))
  }
  const slide = (to: number) => {
    const update = () => {
      setPicked(Math.round(to))
      if (isHeld) setHeld(to)
    }
    if (isHeld && isLanding.current) glideToFinger(update)
    else update()
    isLanding.current = false
  }
  /** The browser's own slider only starts to follow a finger after some 15 px, so its moves are read here. */
  const follow = ({ clientX, clientY, currentTarget }: PointerEvent<HTMLInputElement>) => {
    if (!isHeld) return
    const { x, y } = pressed.current!
    // A finger on its way up or down is scrolling the page.
    if (!dragging && Math.abs(clientX - x) <= Math.abs(clientY - y)) return
    setDragging(true)
    const track = currentTarget.getBoundingClientRect()
    const markerWidth = marker.current!.offsetWidth
    const part = (clientX - track.left - markerWidth / 2) / (track.width - markerWidth)
    slide(Math.min(1, Math.max(0, part)) * dearestFee)
  }
  // The finger may be lifted anywhere on the page.
  useEffect(() => {
    if (!isHeld) return
    const letGo = () => {
      setHeld(undefined)
      setDragging(false)
    }
    // The page scrolled after all, so the fee was not meant to change.
    const takeBack = () => {
      setPicked(pressed.current!.picked)
      letGo()
    }
    window.addEventListener('pointerup', letGo)
    window.addEventListener('pointercancel', takeBack)
    return () => {
      window.removeEventListener('pointerup', letGo)
      window.removeEventListener('pointercancel', takeBack)
    }
  }, [isHeld])

  return (
    <>
      <BackBar onBack={onBack} />

      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        What fee do you see?
      </h1>

      <div className={`fee-seen${isHeld ? ' held' : ''}${dragging ? ' dragging' : ''}`} style={place as CSSProperties}>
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
            step={isHeld ? 'any' : 1}
            value={held ?? fee}
            aria-label="Fee you see"
            aria-valuetext={`$${fee}`}
            onChange={(event) => slide(Number(event.target.value))}
            onPointerDown={press}
            onPointerMove={follow}
          />
          <span className="fee-track" aria-hidden="true">
            <span className={isExpensive(area, day, hour) ? 'usual-bar expensive' : 'usual-bar'} />
            <span className="fee-marker" ref={marker} />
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
