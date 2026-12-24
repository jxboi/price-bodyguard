import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { clockDay, clockHour, clockStart } from './clock'
import { OpeningScreen } from './OpeningScreen'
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
  const today = clockDay(time)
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

  // Both screens stay on the page, so each keeps its choices and scroll position,
  // and a move can turn around halfway.
  return (
    <div className="stage">
      <main className="phone">
        <div className="screen opening-screen" inert={planOpen}>
          <OpeningScreen today={today} hour={clockHour(time)} planButton={planButton} onPlan={openPlan} />
        </div>
        <div className="screen plan-screen" inert={!planOpen}>
          <PlanScreen today={today} heading={planHeading} onBack={closePlan} />
        </div>
      </main>
      <TestClock time={time} onSkip={setTime} />
    </div>
  )
}
