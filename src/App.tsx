import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { clockDay, clockHour, minutesPerDay, type ClockTime } from './clock'
import { LockScreen } from './LockScreen'
import { comingNudges, currentNudge, gotItReply, remindLater, reminderPromise, remindReply, replyDuration, type Reminder } from './nudge'
import { OpeningScreen } from './OpeningScreen'
import { activatePlan, planReminder, type ActivePlan, type Plan } from './plan'
import { PlanScreen } from './PlanScreen'
import { PlansScreen } from './PlansScreen'
import { forget, load, save } from './saved'
import { TestClock } from './TestClock'

/** Shows the top of the app again if the page was scrolled down to the test control. */
function scrollToTop() {
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: lessMotion ? 'instant' : 'smooth' })
}

type Screen = 'opening' | 'plan' | 'plans'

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
  // With no plan left there is nothing to see among the plans.
  const screen = lastOpened === 'plans' && coming.length === 0 ? 'opening' : lastOpened
  const planButton = useRef<HTMLButtonElement>(null)
  const plansButton = useRef<HTMLButtonElement>(null)
  const planHeading = useRef<HTMLHeadingElement>(null)
  const plansHeading = useRef<HTMLHeadingElement>(null)
  const lockScreen = useRef<HTMLElement>(null)

  // Focus follows the move, so the keyboard and screen readers carry on from the
  // new screen. It can only land there once that screen is no longer inert.
  const moveTo = (next: Screen, place: RefObject<HTMLElement | null>) => {
    flushSync(() => setLastOpened(next))
    place.current!.focus({ preventScroll: true })
    scrollToTop()
  }
  const closePlan = () => moveTo('opening', planButton)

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
    const lastPlace = { opening: planButton, plan: planHeading, plans: plansHeading }[screen]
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
          <div className="screen plans-screen" inert={screen !== 'plans'}>
            <PlansScreen
              coming={coming}
              time={time}
              heading={plansHeading}
              onBack={() => moveTo('opening', plansButton)}
            />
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
