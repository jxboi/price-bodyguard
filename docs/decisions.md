# Decisions

Newest first. One line each: date, choice, reason.

- 2026-12-24: The nudge for a plan where waiting is fine has only "Got it". It comes at the meal itself, so there is no later order to be reminded of, and the agreed reminder promises a saving that is not there.
- 2026-12-24: That nudge comes at the chosen hour and names the usual fee instead of a saving. Unanswered, it leaves after 30 minutes like the early one, so one rule covers both, and for a 5pm meal that is before the climb. This replaces the older line saying such a plan does not nudge yet. The drafted words are in `docs/for-owner.md`.
- 2026-12-24: "Remind in 15 min" is only offered while the reminder would still come before 5:30. On a nudge left unanswered until 5:15 it folds away and "Got it" fills the row, because "15 minutes left before the fee climbs" would be untrue at 5:30.
- 2026-12-24: After "Sure. Back at 5:15." the app comes back, as it does after "Got it", and the grey line above the button says "I'll nudge you again at 5:15pm." until then. The user needs a sign that the reminder is still coming, and the line leaves out the day because it is always tonight.
- 2026-12-24: Planning another day keeps a reminder that is on its way, because the app has promised it. A new time for tonight takes its place, because the dinner it was about has changed.
- 2026-12-24: A reminder nobody answers leaves after 5:30, like the first nudge. Skipping the clock straight from 5pm to 6pm passes it by, as a phone left alone would.
- 2026-12-24: The main button changes to "Nudge me next time" at 5pm, not 6pm. The nudge comes at 5pm, so from then on a plan for that evening's climb is for next week, and offering to beat the climb would be untrue. This replaces the timing in the older line about that button.
- 2026-12-24: The reply to "Got it" takes the message's place on the same nudge, the buttons fold away, and after 3 seconds the app comes back by itself. That is long enough to read one short line and asks for no extra tap. Skipping the clock ends it sooner. "Remind in 15 min" still just closes the nudge until the `remind` feature.
- 2026-12-24: Once today's nudge time has come, a plan for today is for the same day next week, and the plan screen says "I'll nudge you at 5pm next Thursday." A nudge for a time already gone would be a false promise, and the opening screen already says what to do about tonight. The words are in `src/plan.ts`.
- 2026-12-24: The main button says "Nudge me next time" when no climb is ahead that evening, and goes back to "Nudge me before it climbs" the next day. It still opens the plan screen, because other days can be planned. The words are in `src/advice.ts`.
- 2026-12-24: "Nudge me" slides back to the opening screen, where the grey line above the button changes to the plan, such as "Thursday 7pm. I'll nudge you at 5pm." The user needs a sign that it worked, and this adds nothing new to the screen.
- 2026-12-24: One plan at a time. Setting another replaces the first, until the roadmap's "Manage plans".
- 2026-12-24: A nudge nobody answers stays until 5:30, showing how long ago it came, and then leaves. After that "Order by 5:30" is no longer true.
- 2026-12-24: "Got it" and "Remind in 15 min" both just close the nudge and end the plan for now. The approved screen shows them, but their replies and the reminder belong to the `got-it` and `remind` features.
- 2026-12-24: A plan where waiting is fine can be set but does not nudge yet. Its message belongs to the `cheap-later` feature, and the early one would claim a saving that is not there.
- 2026-12-24: The line under the big fee follows the clock. When a later hour that evening is at least $3 cheaper and not expensive it says "Worth waiting. Drops around 9pm.", and when no change is coming it says "Good time to order." The approved line would be untrue from 6pm on, and $3 is already the least saving worth a nudge.
- 2026-12-24: On a phone the test control sits just below the app, a short scroll away. The app fills the whole screen there, so this keeps the control outside it without covering or shrinking anything.
- 2026-12-24: The test control skips 15 minutes or to the next full hour. That reaches 5:15 for the reminder, and never jumps over an hour a nudge could come at.
- 2026-12-24: The simulated clock goes from the end of the 10pm hour straight to 4pm the next day, because there are no sample prices in between. The list and the plan screen then start on the new day, unless the user picked another one.
- 2026-12-24: On small phones the plan screen's bars get shorter so that the day, time, fee and button all fit without scrolling. All days share one scale, so bars can be compared from day to day.
- 2026-12-24: The main button and its grey line stay at the bottom of the opening screen, always in view, and a list too long for the phone fades out as it scrolls behind them. The judge proposed it, and on a small phone the button would otherwise start out of sight.
- 2026-12-24: With reduced motion on, the plan fades in over the opening screen and fades out again. The design rules allow a simple fade, and it still shows that the screen changed.
- 2026-12-24: Both screens stay loaded while the app is open, so going back finds the same day picked and the same scroll position, and a slide can turn around halfway.
- 2026-12-24: With reduced motion on, the day marker and the name colours switch at once, with no fade. The design rules allow no animation there, and a fade would leave a name hard to read halfway through.
- 2026-12-24: The teal marker behind the selected day reaches 10 px past the day's name on each side, so on Monday and Sunday it goes past the text edge. The names themselves stay lined up with the rest of the screen, as in the mockup.
- 2026-12-24: Every range bar uses one fixed scale, $0 to $24, for all days. It matches the mockup, fits the dearest sample range ($15 to $23), and lets days be compared by eye.
- 2026-12-24: On phones narrower than 390 px the big fee and the line under it shrink with the screen, to about 51 px and 14 px at 320. One line at full size does not fit there, and the wording is fixed.
- 2026-12-24: Vite, React and TypeScript, tested with Playwright. Widely known, so any builder can pick it up, and React keeps elements in place between changes, which bars need to glide.
- 2026-12-24: Inter is bundled and used only where the phone has no system font of its own. Text then measures the same on any test machine.
- 2026-12-24: Agents build, merge and continue without approval. The owner wants to test how far the workflow runs on its own.
- 2026-12-24: The user gives only a day and a time. Asking what the meal is for added a step and no value.
- 2026-12-24: The nudge shows inside the app for now. Real push notifications need more setup and are not needed to test the idea.
- 2026-12-24: Sample prices first. How to get real prices is still unproven, and the slice should not wait for it.
- 2026-12-24: Phone web app rather than an app store app. It is the quickest way to try it on a real phone.
