# Decisions

Newest first. One line each: date, choice, reason.

- 2026-12-24: The line under the big fee follows the clock. When a later hour that evening is at least $3 cheaper and not expensive it says "Worth waiting. Drops around 9pm.", and when no change is coming it says "Good time to order." The approved line would be untrue from 6pm on, and $3 is already the least saving worth a nudge.
- 2026-12-24: On a phone the test control sits just below the app, a short scroll away. The app fills the whole screen there, so this keeps the control outside it without covering or shrinking anything.
- 2026-12-24: The test control skips 15 minutes or to the next full hour. That reaches 5:15 for the reminder, and never jumps over an hour a nudge could come at.
- 2026-12-24: The simulated clock goes from the end of the 10pm hour straight to 4pm the next day, because there are no sample prices in between. The list and the plan screen then start on the new day, unless the user picked another one.
- 2026-12-24: "Nudge me" slides back to the opening screen for now, and sets nothing. The approved plan screen shows the button, but what it sets belongs to the `nudge` feature, which should decide what the user sees after tapping it.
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
