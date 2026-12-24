import { useLayoutEffect, useRef, useState, type Ref } from 'react'
import { flushSync } from 'react-dom'
import { BackBar } from './BackBar'
import type { ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange } from './fees'
import { ForwardIcon } from './ForwardIcon'
import type { ComingNudge } from './nudge'
import { formatPlan, isSameEvening, planTitle, type ActivePlan } from './plan'
import { UndoBar } from './UndoBar'

type Props = {
  coming: ComingNudge[]
  time: ClockTime
  heading: Ref<HTMLHeadingElement>
  /** The plan tapped last, or what it was changed to. */
  openedPlan?: ActivePlan
  /** Lies over that plan, while it is still to come. */
  changeButton: Ref<HTMLButtonElement>
  /** What was just cancelled, while it can be undone. */
  cancelled?: { notice: string }
  onBack: () => void
  onChange: (plan: ActivePlan) => void
  onCancel: (row: ComingNudge) => void
  onUndo: () => void
  onUndoEnd: () => void
}

/** The plans that are set. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function PlansScreen(props: Props) {
  const { coming, time, heading, openedPlan, changeButton, cancelled, onBack, onChange, onCancel, onUndo, onUndoEnd } = props
  const undoButton = useRef<HTMLButtonElement>(null)
  // The row cancelled last, where the user carries on if it comes back.
  const [lastCancelled, setLastCancelled] = useState<ComingNudge>()
  const cancelButton = useRef<HTMLButtonElement>(null)

  // The button that was pressed goes away, so focus moves to the one that takes it back.
  const cancel = (row: ComingNudge) => {
    flushSync(() => {
      setLastCancelled(row)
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
        openedPlan={openedPlan}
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

type ListProps = Pick<Props, 'coming' | 'time' | 'openedPlan' | 'changeButton' | 'onChange' | 'onCancel'> & {
  lastCancelled?: ComingNudge
  /** Goes to the row that was cancelled last. */
  cancelButton: Ref<HTMLButtonElement>
}

/** A plan in the list. The key stays with the row when its plan is changed. */
type Row = { key: number; nudge: ComingNudge }

const isSame = (a: ComingNudge, b?: ComingNudge) => a.kind === b?.kind && a.plan === b.plan
const isSameDinner = (a: ComingNudge, b: ComingNudge) => a.kind === b.kind && isSameEvening(a.plan, b.plan)

/**
 * Everything coming, and the rows that are over and still folding away. A plan moved
 * to another evening keeps its row if its place in the list is the same, and its words
 * fade. Otherwise the old row folds away and a new one unfolds in the new place.
 */
function updateRows(rows: Row[], coming: ComingNudge[]): Row[] {
  const rowOf = (nudge: ComingNudge) => rows.find((row) => isSameDinner(row.nudge, nudge))
  const isStaying = (row: Row) => coming.some((nudge) => isSameDinner(nudge, row.nudge))
  const added = coming.filter((nudge) => nudge.kind === 'plan' && !rowOf(nudge))
  const gone = rows.filter((row) => row.nudge.kind === 'plan' && !isStaying(row))
  const place = rows.filter((row) => isStaying(row) || row === gone[0]).indexOf(gone[0])
  const moved = added.length === 1 && gone.length === 1 && coming.indexOf(added[0]) === place ? gone[0] : undefined

  let nextKey = Math.max(0, ...rows.map(({ key }) => key)) + 1
  const current = coming.map((nudge) => {
    const row = rowOf(nudge) ?? (nudge === added[0] ? moved : undefined)
    return { key: row?.key ?? nextKey++, nudge }
  })
  const leaving = rows.filter((row) => !isStaying(row) && row !== moved)
  return [...current, ...leaving].sort((a, b) => a.nudge.plan.nudgeAt - b.nudge.plan.nudgeAt)
}

function PlanList(props: ListProps) {
  const { coming, time, openedPlan, changeButton, lastCancelled, cancelButton, onChange, onCancel } = props
  const list = useRef<HTMLUListElement>(null)
  const [rows, setRows] = useState(() => updateRows([], coming))
  if (coming.some((nudge) => !rows.some((row) => isSame(row.nudge, nudge)))) setRows(updateRows(rows, coming))
  const isComing = (row: Row) => coming.some((nudge) => isSame(nudge, row.nudge))

  // Once every fold has finished, only what is coming stays on the page.
  const hasLeaving = !rows.every(isComing)
  useLayoutEffect(() => {
    if (!hasLeaving) return
    let changedAgain = false
    const folds = list.current!.getAnimations({ subtree: true })
    Promise.allSettled(folds.map((fold) => fold.finished)).then(() => {
      if (!changedAgain) setRows((rows) => rows.filter(isComing))
    })
    return () => {
      changedAgain = true
    }
  }, [hasLeaving, coming])

  return (
    <ul className="plans" ref={list}>
      {rows.map((row) => {
        const { kind, plan, promise } = row.nudge
        return (
          <li className="plan" key={row.key} inert={!isComing(row)}>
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
                    ref={plan === openedPlan ? changeButton : undefined}
                    onClick={() => onChange(plan)}
                  />
                </>
              )}
              <button
                className="text-button cancel-plan"
                type="button"
                aria-label={`Cancel ${formatPlan(plan, time)}`}
                ref={isSame(row.nudge, lastCancelled) ? cancelButton : undefined}
                onClick={() => onCancel(row.nudge)}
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
