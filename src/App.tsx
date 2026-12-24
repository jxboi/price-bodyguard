import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { clockDay, clockHour, clockStart, type ClockTime } from './clock'
import { LockScreen } from './LockScreen'
import { gotItReply, isNudging, replyDuration } from './nudge'
import { OpeningScreen } from './OpeningScreen'
import { activatePlan, planReminder, type ActivePlan } from './plan'
import { PlanScreen } from './PlanScreen'
import { TestClock } from './TestClock'

/** Shows the top of the app again if the page was scrolled down to the test control. */
function scrollToTop() {
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: lessMotion ? 'instant' : 'smooth' })
}

export function App() {
  const [planOpen, setPlanOpen] = useState(false)
  const [time, setTime] = useState(clockStart)
  const [plan, setPlan] = useState<ActivePlan>()
  const nudging = plan !== undefined && isNudging(plan, time)
  // What the app says back once the nudge is answered, for a moment.
  const [reply, setReply] = useState<string>()
  const locked = nudging || reply !== undefined
  const planButton = useRef<HTMLButtonElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)
  const lockScreen = useRef<HTMLElement>(null)

  // Focus follows the move, so the keyboard and screen readers carry on from the
  // new screen. It can only land there once that screen is no longer inert.
  const openPlan = () => {
    flushSync(() => setPlanOpen(true))
    planHeading.current!.focus({ preventScroll: true })
    scrollToTop()
  }
  const closePlan = () => {
    flushSync(() => setPlanOpen(false))
    planButton.current!.focus({ preventScroll: true })
    scrollToTop()
  }

  // The test control may have been scrolled to, which hides the top of the phone.
  useEffect(() => {
    if (nudging) scrollToTop()
  }, [nudging])

  // Goes back to the app from the lock screen, to where the user left it.
  const unlock = () => {
    // Someone who has moved on to the test control keeps their place there.
    const focus = document.activeElement
    const focusMoves = focus === document.body || lockScreen.current!.contains(focus)
    flushSync(() => {
      setPlan(undefined)
      setReply(undefined)
    })
    const lastPlace = planOpen ? planHeading : planButton
    if (focusMoves) lastPlace.current!.focus({ preventScroll: true })
  }

  // The plan ends at once, so it can never nudge twice, even if the clock is skipped mid-reply.
  const gotIt = () => {
    setPlan(undefined)
    setReply(gotItReply)
  }

  const leaveAfterReply = useEffectEvent(unlock)
  useEffect(() => {
    if (reply === undefined) return
    const timer = setTimeout(leaveAfterReply, replyDuration)
    return () => clearTimeout(timer)
  }, [reply])

  const skipClock = (next: ClockTime) => {
    setTime(next)
    setReply(undefined)
  }

  // Both screens stay on the page, so each keeps its choices and scroll position,
  // and a move can turn around halfway.
  return (
    <div className="stage">
      <main className="phone">
        <div inert={locked}>
          <div className="screen opening-screen" inert={planOpen}>
            <OpeningScreen
              today={clockDay(time)}
              hour={clockHour(time)}
              reminder={plan && time < plan.nudgeAt ? planReminder(plan, time) : undefined}
              planButton={planButton}
              onPlan={openPlan}
            />
          </div>
          <div className="screen plan-screen" inert={!planOpen}>
            <PlanScreen
              time={time}
              heading={planHeading}
              onBack={closePlan}
              onSet={(picked) => {
                setPlan(activatePlan(picked, time))
                closePlan()
              }}
            />
          </div>
        </div>
        <LockScreen
          ref={lockScreen}
          plan={nudging ? plan : undefined}
          reply={reply}
          time={time}
          onRemind={unlock}
          onGotIt={gotIt}
        />
      </main>
      <TestClock time={time} onSkip={skipClock} />
    </div>
  )
}
