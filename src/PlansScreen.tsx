import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { BackBar } from './BackBar'
import type { ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange } from './fees'
import { ForwardIcon } from './ForwardIcon'
import type { ComingNudge } from './nudge'
import { formatPlan, planTitle } from './plan'
import { UndoBar } from './UndoBar'

type Props = {
  coming: ComingNudge[]
  time: ClockTime
  heading: Ref<HTMLHeadingElement>
  /** Lies over the plan that can be changed, while there is one. */
  changeButton: Ref<HTMLButtonElement>
  /** What was just cancelled, while it can be undone. */
  cancelled?: { notice: string }
  onBack: () => void
  onChange: () => void
  onCancel: (row: ComingNudge) => void
  onUndo: () => void
  onUndoEnd: () => void
}

/** The plans that are set. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function PlansScreen(props: Props) {
  const { coming, time, heading, changeButton, cancelled, onBack, onChange, onCancel, onUndo, onUndoEnd } = props
  const undoButton = useRef<HTMLButtonElement>(null)
  // The row cancelled last, where the user carries on if it comes back.
  const [lastCancelled, setLastCancelled] = useState<ComingNudge['kind']>()
  const cancelButton = useRef<HTMLButtonElement>(null)

  // The button that was pressed goes away, so focus moves to the one that takes it back.
  const cancel = (row: ComingNudge) => {
    flushSync(() => {
      setLastCancelled(row.kind)
      onCancel(row)
    })
    undoButton.current!.focus({ preventScroll: true })
  }
  const undo = () => {
    flushSync(onUndo)
    cancelButton.current!.focus()
  }

  return (
    <>
      <BackBar onBack={onBack} />
      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        Your plans
      </h1>
      <PlanList
        coming={coming}
        time={time}
        changeButton={changeButton}
        lastCancelled={lastCancelled}
        cancelButton={cancelButton}
        onChange={onChange}
        onCancel={cancel}
      />
      <UndoBar cancelled={cancelled} undoButton={undoButton} onUndo={undo} onEnd={onUndoEnd} />
    </>
  )
}

type ListProps = Pick<Props, 'coming' | 'time' | 'changeButton' | 'onChange' | 'onCancel'> & {
  lastCancelled?: ComingNudge['kind']
  /** Goes to the row that was cancelled last. */
  cancelButton: Ref<HTMLButtonElement>
}

function PlanList({ coming, time, changeButton, lastCancelled, cancelButton, onChange, onCancel }: ListProps) {
  const list = useRef<HTMLUListElement>(null)
  // A plan that is changed keeps its row, where the old words fade to the new ones.
  const isComing = ({ kind }: ComingNudge) => coming.some((nudge) => nudge.kind === kind)

  // Everything still visible: what is coming, and plans that are over and folding away.
  const [shown, setShown] = useState(coming)
  if (coming.some(({ plan, promise }) => !shown.some((row) => row.plan === plan && row.promise === promise))) {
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
        const { kind, plan, promise } = row
        return (
          <li className="plan" key={kind} inert={!isComing(row)}>
            <div className="plan-details">
              <h2 className="plan-title">
                <CrossFade text={planTitle(plan, time)} />
              </h2>
              <span className="plan-range">
                <CrossFade text={formatRange(feeRange(plan.day, plan.hour))} />
              </span>
              <p className="plan-promise">
                <CrossFade text={promise} />
              </p>
              {/* A reminder only informs. Its dinner is moved by planning a new time for tonight. */}
              {kind === 'plan' && (
                <>
                  <ForwardIcon />
                  <button
                    className="change-plan"
                    type="button"
                    aria-label={`Change ${formatPlan(plan, time)}`}
                    ref={changeButton}
                    onClick={onChange}
                  />
                </>
              )}
              <button
                className="text-button cancel-plan"
                type="button"
                aria-label={`Cancel ${formatPlan(plan, time)}`}
                ref={kind === lastCancelled ? cancelButton : undefined}
                onClick={() => onCancel(row)}
              >
                <span>Cancel</span>
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
