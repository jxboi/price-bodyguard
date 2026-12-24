import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { clockDay, clockHour, clockStart } from './clock'
import { LockScreen } from './LockScreen'
import { isNudging } from './nudge'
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
  const planButton = useRef<HTMLButtonElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)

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

  // Either answer ends the plan, so it can never nudge twice.
  const endPlan = () => {
    flushSync(() => setPlan(undefined))
    const lastPlace = planOpen ? planHeading : planButton
    lastPlace.current!.focus({ preventScroll: true })
  }

  // Both screens stay on the page, so each keeps its choices and scroll position,
  // and a move can turn around halfway.
  return (
    <div className="stage">
      <main className="phone">
        <div inert={nudging}>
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
        <LockScreen plan={nudging ? plan : undefined} time={time} onRemind={endPlan} onGotIt={endPlan} />
      </main>
      <TestClock time={time} onSkip={setTime} />
    </div>
  )
}
