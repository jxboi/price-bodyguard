import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import { BackBar } from './BackBar'
import type { ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange } from './fees'
import type { ComingNudge } from './nudge'
import { planTitle } from './plan'

type Props = {
  coming: ComingNudge[]
  time: ClockTime
  heading: Ref<HTMLHeadingElement>
  onBack: () => void
}

/** The plans that are set. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function PlansScreen({ coming, time, heading, onBack }: Props) {
  return (
    <>
      <BackBar onBack={onBack} />
      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        Your plans
      </h1>
      <PlanList coming={coming} time={time} />
    </>
  )
}

function PlanList({ coming, time }: { coming: ComingNudge[]; time: ClockTime }) {
  const list = useRef<HTMLUListElement>(null)
  const isComing = ({ plan }: ComingNudge) => coming.some((nudge) => nudge.plan === plan)

  // Everything still visible: what is coming, and plans that are over and folding away.
  const [shown, setShown] = useState(coming)
  if (coming.some(({ plan }) => !shown.some((row) => row.plan === plan))) {
    const leaving = shown.filter((row) => !isComing(row))
    setShown([...coming, ...leaving].sort((a, b) => a.plan.nudgeAt - b.plan.nudgeAt))
  }

  // Once every fold has finished, only what is coming stays on the page.
  const hasLeaving = !shown.every(isComing)
  useLayoutEffect(() => {
    if (!hasLeaving) return
    let changedAgain = false
    const folds = list.current!.getAnimations({ subtree: true })
    Promise.allSettled(folds.map((fold) => fold.finished)).then(() => {
      if (!changedAgain) setShown(coming)
    })
    return () => {
      changedAgain = true
    }
  }, [hasLeaving, coming])

  return (
    <ul className="plans" ref={list}>
      {shown.map((row) => {
        const { plan, promise } = coming.find((nudge) => nudge.plan === row.plan) ?? row
        return (
          <li className="plan" key={plan.nudgeAt} inert={!isComing(row)}>
            <div className="plan-details">
              <h2 className="plan-title">
                <CrossFade text={planTitle(plan, time)} />
              </h2>
              <span className="plan-range">{formatRange(feeRange(plan.day, plan.hour))}</span>
              <p className="plan-promise">
                <CrossFade text={promise} />
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
