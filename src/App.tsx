import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { OpeningScreen } from './OpeningScreen'
import { PlanScreen } from './PlanScreen'

export function App() {
  const [planOpen, setPlanOpen] = useState(false)
  const planButton = useRef<HTMLButtonElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)

  // Focus follows the move, so the keyboard and screen readers carry on from the
  // new screen. It can only land there once that screen is no longer inert.
  const openPlan = () => {
    flushSync(() => setPlanOpen(true))
    planHeading.current!.focus({ preventScroll: true })
  }
  const closePlan = () => {
    flushSync(() => setPlanOpen(false))
    planButton.current!.focus({ preventScroll: true })
  }

  // Both screens stay on the page, so each keeps its choices and scroll position,
  // and a move can turn around halfway.
  return (
    <div className="stage">
      <main className="phone">
        <div className="screen opening-screen" inert={planOpen}>
          <OpeningScreen planButton={planButton} onPlan={openPlan} />
        </div>
        <div className="screen plan-screen" inert={!planOpen}>
          <PlanScreen heading={planHeading} onBack={closePlan} />
        </div>
      </main>
    </div>
  )
}
