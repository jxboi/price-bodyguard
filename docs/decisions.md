# Decisions

Newest first. One line each: date, choice, reason.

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
