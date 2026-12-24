import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { clockDay, clockHour, minutesPerDay, type ClockTime } from './clock'
import { LockScreen } from './LockScreen'
import {
  cancelNotice,
  comingNudges,
  currentNudge,
  gotItReply,
  remindLater,
  reminderPromise,
  remindReply,
  replyDuration,
  type ComingNudge,
  type Reminder,
} from './nudge'
import { OpeningScreen } from './OpeningScreen'
import { activatePlan, planReminder, planTitle, type ActivePlan, type Plan } from './plan'
import { PlanScreen } from './PlanScreen'
import { PlansScreen } from './PlansScreen'
import { forget, load, save } from './saved'
import { TestClock } from './TestClock'

/** Shows the top of the app again if the page was scrolled down to the test control. */
function scrollToTop() {
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: lessMotion ? 'instant' : 'smooth' })
}

/** 'plan' sets a new plan, 'change' moves the one tapped in 'plans'. */
type Screen = 'opening' | 'plan' | 'plans' | 'change'

/** What was just cancelled, and everything that was set before it, to go back to. */
type Cancelled = { titles: string[]; notice: string; before: { plan?: ActivePlan; reminder?: Reminder } }

export function App() {
  const [lastOpened, setLastOpened] = useState<Screen>('opening')
  const [saved] = useState(load)
  const [time, setTime] = useState(saved.time)
  const [plan, setPlan] = useState<ActivePlan | undefined>(saved.plan)
  // Kept apart from the plan, so planning another day does not lose a promised reminder.
  const [reminder, setReminder] = useState<Reminder | undefined>(saved.reminder)
  useEffect(() => save({ time, plan, reminder }), [time, plan, reminder])

  const nudge = currentNudge(plan, reminder, time)
  const nudging = nudge !== undefined
  // What the app says back once the nudge is answered, for a moment.
  const [reply, setReply] = useState<string>()
  const locked = nudging || reply !== undefined
  const coming = comingNudges(plan, reminder, time)
  // Only there while it can still be undone. The plan itself is already gone.
  const [cancelled, setCancelled] = useState<Cancelled>()
  // A plan whose nudge has come can no longer be changed, and with none left there
  // is nothing to see among the plans, except the chance to undo.
  const openScreen = (): Screen => {
    if (lastOpened === 'change' && coming.some(({ kind }) => kind === 'plan')) return 'change'
    if (lastOpened === 'change' || lastOpened === 'plans') return coming.length > 0 || cancelled ? 'plans' : 'opening'
    return lastOpened
  }
  const screen = openScreen()
  // The plan as it was when it was tapped, and how many times one was, so that the
  // screen starts from the plan each time. It stays while the screen slides away.
  const [change, setChange] = useState<{ plan: Plan; count: number }>()
  const planButton = useRef<HTMLButtonElement>(null)
  const plansButton = useRef<HTMLButtonElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)
  const plansHeading = useRef<HTMLHeadingElement>(null)
  const changeButton = useRef<HTMLButtonElement>(null)
  const changeHeading = useRef<HTMLHeadingElement>(null)
  const plansScreen = useRef<HTMLDivElement>(null)
  const lockScreen = useRef<HTMLElement>(null)

  // Focus follows the move, so the keyboard and screen readers carry on from the
  // new screen. It can only land there once that screen is no longer inert.
  const moveTo = (next: Screen, place: RefObject<HTMLElement | null>) => {
    flushSync(() => {
      setLastOpened(next)
      setCancelled(undefined)
    })
    place.current!.focus({ preventScroll: true })
    scrollToTop()
  }
  const closePlan = () => moveTo('opening', planButton)
  const openChange = () => {
    setChange({ plan: plan!, count: (change?.count ?? 0) + 1 })
    moveTo('change', changeHeading)
  }
  const closeChange = () => moveTo('plans', changeButton)
  // With no plan left, the line that leads to the plans cannot be tapped.
  const closePlans = () => moveTo('opening', coming.length > 0 ? plansButton : planButton)

  // Several cancelled in a row are undone together, so that none is lost.
  const cancel = ({ kind, plan: gone }: ComingNudge) => {
    const titles = [...(cancelled?.titles ?? []), planTitle(gone, time)]
    setCancelled({ titles, notice: cancelNotice(titles), before: cancelled?.before ?? { plan, reminder } })
    if (kind === 'reminder') setReminder(undefined)
    else setPlan(undefined)
  }
  const undoCancel = () => {
    setPlan(cancelled!.before.plan)
    setReminder(cancelled!.before.reminder)
    setCancelled(undefined)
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
    const lastPlace = { opening: planButton, plan: planHeading, plans: plansHeading, change: changeHeading }[screen]
    if (focusMoves) lastPlace.current!.focus({ preventScroll: true })
  }

  // What was answered ends at once, so it can never come twice, even if the clock is skipped mid-reply.
  const gotIt = () => {
    if (nudge?.kind === 'reminder') setReminder(undefined)
    else setPlan(undefined)
    setReply(gotItReply)
  }
  const remind = () => {
    const next = remindLater(plan!, time)
    setPlan(undefined)
    setReminder(next)
    setReply(remindReply(next))
  }

  const startPlan = (picked: Plan) => {
    const next = activatePlan(picked, time)
    setPlan(next)
    // A new time for tonight takes the place of the dinner the reminder was about.
    if (reminder && next.nudgeAt - reminder.at < minutesPerDay / 2) setReminder(undefined)
  }

  // The newest promise, so that setting a plan always shows that it worked.
  const promise = () => {
    if (plan && time < plan.nudgeAt) return planReminder(plan, time)
    if (reminder && time < reminder.at) return reminderPromise(reminder)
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
    <div className="stage">
      <main className="phone">
        <div inert={locked}>
          <div className="screen opening-screen" inert={screen !== 'opening'}>
            <OpeningScreen
              today={clockDay(time)}
              hour={clockHour(time)}
              reminder={promise()}
              planButton={planButton}
              plansButton={plansButton}
              onPlan={() => moveTo('plan', planHeading)}
              onSeePlans={() => moveTo('plans', plansHeading)}
            />
          </div>
          <div className="screen plan-screen" inert={screen !== 'plan'}>
            <PlanScreen
              time={time}
              heading={planHeading}
              onBack={closePlan}
              onSet={(picked) => {
                startPlan(picked)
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
              time={time}
              heading={plansHeading}
              changeButton={changeButton}
              cancelled={cancelled}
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
                time={time}
                planToChange={change.plan}
                heading={changeHeading}
                onBack={closeChange}
                onSet={(picked) => {
                  startPlan(picked)
                  closeChange()
                }}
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
    </div>
  )
}
