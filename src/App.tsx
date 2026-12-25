import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { AddFeeScreen } from './AddFeeScreen'
import { AreaScreen } from './AreaScreen'
import { clockDay, clockHour, type ClockTime } from './clock'
import { LockScreen } from './LockScreen'
import {
  cancelNotice,
  comingNudges,
  currentNudge,
  gotItReply,
  isOpen,
  openingLine,
  remindLater,
  remindReply,
  replaceNotice,
  replyDuration,
  type ComingNudge,
  type Reminder,
} from './nudge'
import { OpeningScreen } from './OpeningScreen'
import { activatePlan, addPlan, isSameEvening, otherArea, planTitle, type ActivePlan, type Plan } from './plan'
import { PlanScreen } from './PlanScreen'
import { PlansScreen } from './PlansScreen'
import { forget, load, save } from './saved'
import { addFeeOffer, addSeenFee, removeFeeSeenNow } from './shared'
import { TapGuard, type Spot } from './TapGuard'
import { TestClock } from './TestClock'

const scrollBehavior = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')

/** Shows the top of the app again if the page was scrolled down to the test control. */
function scrollToTop() {
  window.scrollTo({ top: 0, behavior: scrollBehavior() })
}

/** 'plan' sets a new plan, 'change' moves the one tapped in 'plans', 'fee' adds the fee seen now. */
type Screen = 'opening' | 'area' | 'fee' | 'plan' | 'plans' | 'change'

/** The plan that was tapped, or what it was changed to, and how many times one was tapped. */
type Change = { plan: ActivePlan; count: number }

/** What was just cancelled or replaced, and how everything was before it, to go back to. */
type Cancelled = {
  titles: string[]
  notice: string
  before: { plans: ActivePlan[]; reminder?: Reminder; change?: Change }
}

export function App() {
  const [lastOpened, setLastOpened] = useState<Screen>('opening')
  const [saved] = useState(load)
  const [time, setTime] = useState(saved.time)
  const [plans, setPlans] = useState(saved.plans)
  // Kept apart from the plans, so planning another day does not lose a promised reminder.
  const [reminder, setReminder] = useState<Reminder | undefined>(saved.reminder)
  // The fees the user saw and added, each for one area.
  const [seen, setSeen] = useState(saved.seen)
  // Whose fees the app shows. A plan keeps the area it was set for.
  const [area, setArea] = useState(saved.area)
  useEffect(() => save({ time, area, plans, reminder, seen }), [time, area, plans, reminder, seen])

  const nudge = currentNudge(plans, reminder, time, area)
  const nudging = nudge !== undefined
  // What the app says back once the nudge is answered, for a moment.
  const [reply, setReply] = useState<string>()
  const locked = nudging || reply !== undefined
  const coming = comingNudges(plans, reminder, time)
  // The plan just set. The opening screen's line is about it, as a sign that it worked,
  // until the app is opened again. From then on it is about what comes next.
  const [justSet, setJustSet] = useState<ActivePlan>()
  useEffect(() => {
    const leaveApp = () => {
      if (document.hidden) setJustSet(undefined)
    }
    document.addEventListener('visibilitychange', leaveApp)
    return () => document.removeEventListener('visibilitychange', leaveApp)
  }, [])
  // Only there while it can still be undone. The plan itself is already gone.
  const [cancelled, setCancelled] = useState<Cancelled>()
  // The row whose "Cancel" was pressed last, where the user carries on if it comes back.
  const [lastCancelled, setLastCancelled] = useState<ComingNudge>()
  // The count has the screen start from the plan each time. It stays while the screen
  // slides away.
  const [change, setChange] = useState<Change>()
  // A plan whose nudge has come can no longer be changed, and with none left there
  // is nothing to see among the plans, except the chance to undo.
  const openScreen = (): Screen => {
    if (lastOpened === 'change' && coming.some(({ plan }) => plan === change?.plan)) return 'change'
    if (lastOpened === 'change' || lastOpened === 'plans') return coming.length > 0 || cancelled ? 'plans' : 'opening'
    return lastOpened
  }
  const screen = openScreen()
  // How many times a fee was about to be added, so that each time starts afresh.
  const [feeVisits, setFeeVisits] = useState(0)
  const areaButton = useRef<HTMLButtonElement>(null)
  const areaHeading = useRef<HTMLHeadingElement>(null)
  const feeButton = useRef<HTMLButtonElement>(null)
  const feeHeading = useRef<HTMLHeadingElement>(null)
  const planButton = useRef<HTMLButtonElement>(null)
  const plansButton = useRef<HTMLButtonElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)
  const plansHeading = useRef<HTMLHeadingElement>(null)
  const changeButton = useRef<HTMLButtonElement>(null)
  const changeHeading = useRef<HTMLHeadingElement>(null)
  const plansScreen = useRef<HTMLDivElement>(null)
  const cancelButton = useRef<HTMLButtonElement>(null)
  const undoButton = useRef<HTMLButtonElement>(null)
  const lockScreen = useRef<HTMLElement>(null)
  // Where the screen was last pressed, and the press that led to the screen now open.
  const lastPress = useRef<Spot>(undefined)
  const [movedFrom, setMovedFrom] = useState<Spot>()

  // Focus follows the move, so the keyboard and screen readers carry on from the
  // new screen. It can only land there once that screen is no longer inert.
  const moveTo = (next: Screen, place: RefObject<HTMLElement | null>, replaced?: Cancelled) => {
    flushSync(() => {
      setLastOpened(next)
      setCancelled(replaced)
      setMovedFrom(lastPress.current)
    })
    lastPress.current = undefined
    place.current!.focus({ preventScroll: true })
    scrollToTop()
  }
  const openFee = () => {
    setFeeVisits(feeVisits + 1)
    moveTo('fee', feeHeading)
  }
  const closeFee = () => moveTo('opening', feeButton)
  const closeArea = () => moveTo('opening', areaButton)
  const closePlan = () => moveTo('opening', planButton)
  const openPlans = () => {
    // A long list may have been left further down.
    plansScreen.current!.scrollTop = 0
    moveTo('plans', plansHeading)
  }
  const openChange = (plan: ActivePlan) => {
    setChange({ plan, count: (change?.count ?? 0) + 1 })
    moveTo('change', changeHeading)
  }
  const closeChange = () => moveTo('plans', changeButton)
  // A plan that was moved or brought back can be out of sight in a long list. Once its
  // row has unfolded, the list glides to it.
  const glideToRow = async (control: RefObject<HTMLElement | null>) => {
    const moves = plansScreen.current!.getAnimations({ subtree: true })
    await Promise.allSettled(moves.map((move) => move.finished))
    if (plansScreen.current?.inert) return
    control.current?.closest('.plan')?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
  }
  const saveChange = (picked: Plan) => {
    const { plan, count } = change!
    const next = startPlan(picked, plan)
    setChange({ plan: next, count })
    // An evening holds one dinner, so the one that was there makes way, and can come back.
    const other = coming.find((nudge) => nudge.plan !== plan && isSameEvening(nudge.plan, next))
    if (other) {
      const title = planTitle(other.plan, time)
      setLastCancelled(undefined)
      moveTo('plans', undoButton, {
        titles: [title],
        notice: replaceNotice(title),
        before: { plans, reminder, change },
      })
    } else closeChange()
    glideToRow(changeButton)
  }
  // With no plan left, the line that leads to the plans cannot be tapped.
  const closePlans = () => moveTo('opening', coming.length > 0 ? plansButton : planButton)

  const drop = (gone: ActivePlan) => setPlans(plans.filter((plan) => plan !== gone))

  // Several cancelled in a row are undone together, so that none is lost.
  const cancel = (row: ComingNudge) => {
    const titles = [...(cancelled?.titles ?? []), planTitle(row.plan, time)]
    const before = cancelled?.before ?? { plans, reminder, change }
    flushSync(() => {
      setLastCancelled(row)
      setCancelled({ titles, notice: cancelNotice(titles), before })
      if (row.kind === 'reminder') setReminder(undefined)
      else drop(row.plan)
    })
    // The button that was pressed goes away, so focus moves to the one that takes it back.
    undoButton.current!.focus({ preventScroll: true })
  }
  const undoCancel = () => {
    const { before } = cancelled!
    flushSync(() => {
      setPlans(before.plans)
      setReminder(before.reminder)
      setChange(before.change)
      setCancelled(undefined)
    })
    // After a move, the user carries on from the plan that was moved.
    const control = cancelButton.current ? cancelButton : changeButton
    control.current!.focus({ preventScroll: true })
    glideToRow(control)
  }
  const endUndo = () => {
    const focusLeaves = coming.length === 0 && plansScreen.current!.contains(document.activeElement)
    if (focusLeaves) moveTo('opening', planButton)
    else setCancelled(undefined)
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
    flushSync(() => setReply(undefined))
    const places = {
      opening: planButton,
      area: areaHeading,
      fee: feeHeading,
      plan: planHeading,
      plans: plansHeading,
      change: changeHeading,
    }
    if (focusMoves) places[screen].current!.focus({ preventScroll: true })
  }

  // What was answered ends at once, so it can never come twice, even if the clock is skipped mid-reply.
  const gotIt = () => {
    if (nudge!.kind === 'reminder') setReminder(undefined)
    else drop(nudge!.plan)
    setReply(gotItReply)
  }
  const remind = () => {
    const next = remindLater(nudge!.plan, time)
    drop(nudge!.plan)
    setReminder(next)
    setReply(remindReply(next))
  }

  /** Sets a plan, in place of the one being changed if there is one. */
  const startPlan = (picked: Plan, changed?: ActivePlan) => {
    const next = activatePlan(picked, time)
    setPlans(addPlan(plans.filter((plan) => plan !== changed), next))
    // A new time for tonight takes the place of the dinner the reminder was about.
    if (reminder && isSameEvening(reminder.plan, next)) setReminder(undefined)
    return next
  }

  const lineAbout = coming.find(({ plan }) => plan === justSet) ?? coming[0]

  const leaveAfterReply = useEffectEvent(unlock)
  useEffect(() => {
    if (reply === undefined) return
    const timer = setTimeout(leaveAfterReply, replyDuration)
    return () => clearTimeout(timer)
  }, [reply])

  const skipClock = (next: ClockTime) => {
    setTime(next)
    setPlans(plans.filter((plan) => isOpen(plan, next)))
    // Time has gone by, as it does between two visits.
    setJustSet(undefined)
    setReply(undefined)
    // Its nudge may have been due by now, so it can no longer simply come back.
    setCancelled(undefined)
  }

  // Loading the page again resets everything, the days and times picked too.
  const startOver = () => {
    forget()
    location.reload()
  }

  // Every screen stays on the page, so each keeps its choices and scroll position,
  // and a move can turn around halfway.
  return (
    <div
      className="stage"
      onPointerDownCapture={({ clientX, clientY }) => {
        lastPress.current = { x: clientX, y: clientY }
      }}
    >
      <main className="phone">
        <div inert={locked}>
          <div className="screen opening-screen" inert={screen !== 'opening'}>
            <OpeningScreen
              area={area}
              today={clockDay(time)}
              hour={clockHour(time)}
              reminder={lineAbout && openingLine(lineAbout, time)}
              reminderArea={lineAbout && otherArea(lineAbout.plan, area)}
              feeOffer={addFeeOffer(seen, area, time)}
              areaButton={areaButton}
              feeButton={feeButton}
              planButton={planButton}
              plansButton={plansButton}
              onArea={() => moveTo('area', areaHeading)}
              onAddFee={openFee}
              onPlan={() => moveTo('plan', planHeading)}
              onSeePlans={openPlans}
            />
          </div>
          <div className="screen area-screen" inert={screen !== 'area'}>
            <AreaScreen
              area={area}
              time={time}
              heading={areaHeading}
              onBack={closeArea}
              onPick={(picked) => {
                setArea(picked)
                closeArea()
              }}
            />
          </div>
          <div className="screen fee-screen" inert={screen !== 'fee'}>
            <AddFeeScreen
              key={feeVisits}
              area={area}
              time={time}
              seen={seen}
              heading={feeHeading}
              onBack={closeFee}
              onAdd={(fee) => {
                setSeen(addSeenFee(seen, { area, at: time, fee }))
                closeFee()
              }}
              onRemove={() => {
                setSeen(removeFeeSeenNow(seen, area, time))
                closeFee()
              }}
            />
          </div>
          <div className="screen plan-screen" inert={screen !== 'plan'}>
            <PlanScreen
              area={area}
              time={time}
              heading={planHeading}
              onBack={closePlan}
              onSet={(picked) => {
                setJustSet(startPlan(picked))
                closePlan()
              }}
            />
          </div>
          <div
            className={screen === 'change' ? 'screen plans-screen behind' : 'screen plans-screen'}
            ref={plansScreen}
            inert={screen !== 'plans'}
          >
            <PlansScreen
              coming={coming}
              area={area}
              time={time}
              heading={plansHeading}
              openedPlan={change?.plan}
              changeButton={changeButton}
              lastCancelled={lastCancelled}
              cancelButton={cancelButton}
              cancelled={cancelled}
              undoButton={undoButton}
              onBack={closePlans}
              onChange={openChange}
              onCancel={cancel}
              onUndo={undoCancel}
              onUndoEnd={endUndo}
            />
          </div>
          <div className="screen change-screen" inert={screen !== 'change'}>
            {change && (
              <PlanScreen
                key={change.count}
                area={area}
                time={time}
                planToChange={change.plan}
                heading={changeHeading}
                onBack={closeChange}
                onSet={saveChange}
              />
            )}
          </div>
        </div>
        <LockScreen
          ref={lockScreen}
          nudge={nudge}
          reply={reply}
          time={time}
          onRemind={remind}
          onGotIt={gotIt}
        />
      </main>
      <TestClock time={time} onSkip={skipClock} onStartOver={startOver} />
      <TapGuard spot={movedFrom} />
    </div>
  )
}
