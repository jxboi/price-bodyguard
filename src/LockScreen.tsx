import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import { clockFace, formatDate, type ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { nudgeAge, type Nudge } from './nudge'

type Props = {
  ref: Ref<HTMLElement>
  /** The nudge to show. With no nudge and no reply there is nothing to say, which hides the screen. */
  nudge?: Nudge
  /** The answer to the button just pressed. It takes the place of the message. */
  reply?: string
  time: ClockTime
  onRemind: () => void
  onGotIt: () => void
}

/** What the lock screen last showed. */
type Shown = {
  nudge: Nudge
  time: ClockTime
  isOpen: boolean
  /** When the nudge that opened the screen came. */
  openedAt: ClockTime
  answered: boolean
  /** The last reply, which also stays while it fades away. */
  reply?: string
}

/** A stand-in for the phone's lock screen, where a real nudge would arrive. */
export function LockScreen({ ref, nudge, reply, time, onRemind, onGotIt }: Props) {
  // What it last showed stays on it while it fades away.
  const [shown, setShown] = useState<Shown>()
  const isOpen = nudge !== undefined || reply !== undefined
  if (nudge && (nudge.at !== shown?.nudge.at || time !== shown.time)) {
    // A reminder that comes while the reply is still up unfolds in its place.
    // Any other nudge starts afresh.
    const stays = shown?.isOpen ? shown : undefined
    setShown({ nudge, time, isOpen, openedAt: stays?.openedAt ?? nudge.at, answered: false, reply: stays?.reply })
  } else if (shown && reply && (!shown.answered || reply !== shown.reply)) {
    setShown({ ...shown, answered: true, reply })
  } else if (shown && isOpen !== shown.isOpen) {
    setShown({ ...shown, isOpen })
  }

  // The button that was pressed goes away, so focus waits on the nudge itself.
  const card = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (reply) card.current!.focus({ preventScroll: true })
  }, [reply])

  return (
    <section className="lock-screen" aria-label="Lock screen" ref={ref} inert={!isOpen}>
      <Skyline />
      {shown && (
        <>
          <p className="lock-date">{formatDate(shown.time)}</p>
          <p className="lock-time">
            <CrossFade text={clockFace(shown.time)} />
          </p>
          <div
            key={shown.openedAt}
            className={shown.answered ? 'nudge answered' : 'nudge'}
            ref={card}
            tabIndex={-1}
          >
            <div className="nudge-body" role="alert">
              <img className="nudge-icon" src={`${import.meta.env.BASE_URL}icon.svg`} alt="" />
              <h2 className="nudge-app">Price bodyguard</h2>
              <span className="nudge-age">
                <CrossFade text={nudgeAge(shown.nudge, shown.time)} />
              </span>
              <div className="nudge-words">
                <p className="nudge-message" aria-hidden={shown.answered}>
                  {shown.nudge.message}
                </p>
                {shown.reply && (
                  <p className="nudge-reply" aria-hidden={!shown.answered}>
                    {shown.reply}
                  </p>
                )}
              </div>
            </div>
            <div className="nudge-answers" inert={shown.answered}>
              <div className="nudge-buttons">
                {shown.nudge.kind === 'early' && (
                  <button
                    className={shown.nudge.canRemind ? 'remind' : 'remind too-late'}
                    type="button"
                    onClick={onRemind}
                  >
                    Remind in 15 min
                  </button>
                )}
                <button className="got-it" type="button" onClick={onGotIt}>
                  Got it
                </button>
              </div>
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
