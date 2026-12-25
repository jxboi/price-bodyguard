import { useEffect, useLayoutEffect, useRef, useState, type Ref, type RefObject } from 'react'
import type { Area } from './areas'
import { AreaTag } from './AreaTag'
import { BackBar } from './BackBar'
import type { ClockTime } from './clock'
import { CrossFade } from './CrossFade'
import { feeRange, formatRange } from './fees'
import { ForwardIcon } from './ForwardIcon'
import type { ComingNudge } from './nudge'
import { formatPlan, isSameEvening, otherArea, planTitle, type ActivePlan } from './plan'
import { UndoBar } from './UndoBar'

type Props = {
  coming: ComingNudge[]
  /** The area in use. A plan for another one says so. */
  area: Area
  time: ClockTime
  heading: Ref<HTMLHeadingElement>
  /** The plan tapped last, or what it was changed to. */
  openedPlan?: ActivePlan
  /** Lies over that plan, while it is still to come. */
  changeButton: Ref<HTMLButtonElement>
  /** The row cancelled last. */
  lastCancelled?: ComingNudge
  /** Goes to that row, while it is there. */
  cancelButton: Ref<HTMLButtonElement>
  /** What was just cancelled or replaced, while it can be undone. */
  cancelled?: { notice: string }
  undoButton: RefObject<HTMLButtonElement | null>
  onBack: () => void
  onChange: (plan: ActivePlan) => void
  onCancel: (row: ComingNudge) => void
  onUndo: () => void
  onUndoEnd: () => void
}

/** The plans that are set. Drafted wording, waiting for the owner: see docs/for-owner.md. */
export function PlansScreen({ heading, cancelled, undoButton, onBack, onUndo, onUndoEnd, ...list }: Props) {
  return (
    <>
      <BackBar onBack={onBack} />
      <h1 className="plan-heading" ref={heading} tabIndex={-1}>
        Your plans
      </h1>
      <PlanList {...list} />
      <UndoBar cancelled={cancelled} undoButton={undoButton} onUndo={onUndo} onEnd={onUndoEnd} />
    </>
  )
}

type ListProps = Omit<Props, 'heading' | 'cancelled' | 'undoButton' | 'onBack' | 'onUndo' | 'onUndoEnd'>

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
  const { coming, area, time, openedPlan, changeButton, lastCancelled, cancelButton, onChange, onCancel } = props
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

  // Only a list that does not fit on the screen gets room below it to scroll into.
  const [isLong, setIsLong] = useState(false)
  useEffect(() => {
    const plans = list.current!
    const screen = plans.parentElement!
    const sizes = new ResizeObserver(() => {
      const room = parseFloat(getComputedStyle(plans).paddingBottom)
      setIsLong(plans.offsetTop + plans.offsetHeight - room > screen.clientHeight)
    })
    sizes.observe(plans)
    sizes.observe(screen)
    return () => sizes.disconnect()
  }, [])

  return (
    <ul className={isLong ? 'plans long' : 'plans'} ref={list}>
      {rows.map((row) => {
        const { kind, plan, promise } = row.nudge
        const other = otherArea(plan, area)
        const name = other ? `${formatPlan(plan, time)} in ${other}` : formatPlan(plan, time)
        return (
          <li className="plan" key={row.key} inert={!isComing(row)}>
            <div className="plan-details">
              <h2 className="plan-title">
                <CrossFade text={planTitle(plan, time)} />
              </h2>
              <span className="plan-range">
                <CrossFade text={formatRange(feeRange(plan.area, plan.day, plan.hour))} />
              </span>
              <p className="plan-promise">
                <CrossFade text={promise} />
              </p>
              <AreaTag area={other} />
              {/* A reminder only informs. Its dinner is moved by planning a new time for tonight. */}
              {kind === 'plan' && (
                <>
                  <ForwardIcon />
                  <button
                    className="change-plan"
                    type="button"
                    aria-label={`Change ${name}`}
                    ref={plan === openedPlan ? changeButton : undefined}
                    onClick={() => onChange(plan)}
                  />
                </>
              )}
              <button
                className="text-button cancel-plan"
                type="button"
                aria-label={`Cancel ${name}`}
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
