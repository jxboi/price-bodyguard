import { useState } from 'react'
import { clockFace, formatDate, type ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { nudgeAge, nudgeMessage } from './nudge'
import type { ActivePlan } from './plan'

type Props = {
  /** The plan to nudge about. Empty when there is nothing to say, which hides the screen. */
  plan?: ActivePlan
  time: ClockTime
  onRemind: () => void
  onGotIt: () => void
}

/** A stand-in for the phone's lock screen, where a real nudge would arrive. */
export function LockScreen({ plan, time, onRemind, onGotIt }: Props) {
  // What it last showed stays on it while it fades away.
  const [shown, setShown] = useState<{ plan: ActivePlan; time: ClockTime }>()
  if (plan && (plan !== shown?.plan || time !== shown.time)) setShown({ plan, time })

  return (
    <section className="lock-screen" aria-label="Lock screen" inert={!plan}>
      <Skyline />
      {shown && (
        <>
          <p className="lock-date">{formatDate(shown.time)}</p>
          <p className="lock-time">
            <CrossFade text={clockFace(shown.time)} />
          </p>
          <div className="nudge">
            <div className="nudge-body" role="alert">
              <img className="nudge-icon" src="/icon.svg" alt="" />
              <h2 className="nudge-app">Price bodyguard</h2>
              <span className="nudge-age">
                <CrossFade text={nudgeAge(shown.plan, shown.time)} />
              </span>
              <p className="nudge-message">{nudgeMessage(shown.plan)}</p>
            </div>
            <div className="nudge-buttons">
              <button type="button" onClick={onRemind}>
                Remind in 15 min
              </button>
              <button className="got-it" type="button" onClick={onGotIt}>
                Got it
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 390 344" aria-hidden="true">
      <circle cx="300" cy="60" r="54" fill="#f2b27a" />
      <path d="M0 344V140H70V100H150V160H214V70H292V130H390V344Z" fill="#2b3a5a" />
      <path d="M0 344V230H46V190H128V250H196V200H262V240H330V180H390V344Z" fill="#1b2742" />
      <path
        d="M62 210h10v12h-10ZM102 232h10v12h-10ZM20 266h10v12h-10ZM212 222h10v12h-10ZM236 252h10v12h-10ZM346 204h10v12h-10ZM366 236h10v12h-10Z"
        fill="#f6d9a8"
      />
    </svg>
  )
}
