# First slice

Opening screen → set a plan → nudge → reminder. The goal is one evening that works from start to finish on a phone.

## In scope

- A web app sized for phones, 320 to 430 px wide. It runs locally, with no backend and no accounts.
- Sample prices, labelled "Sample prices" on the opening and plan screens.
- A simulated clock that starts at Thursday 24 December, 4pm, with a control outside the phone frame to skip forward. Label it as a test control.
- The nudge appears on a simulated lock screen inside the app.

## Not in this slice

Real push notifications, real or shared prices, calendar access, payments, other areas, rides, menu markups, dark mode, app stores.

## Behaviour

- **Opening:** today is selected. Tapping another day updates the list. The big fee always describes right now, for today. The day's cheapest hour has its time in teal.
- **Plan:** pick a day and an hour from 5pm to 10pm. It starts on today at 7pm. The fee for that hour shows as a range.
- **When the nudge comes:** at 5pm on the chosen day, if the chosen hour costs at least $3 more than 5pm. The plan screen says "I'll nudge you at 5pm, while it's $4 to $6."
- **When waiting is fine:** if the chosen hour is not at least $3 dearer, the plan screen says "Cheap by then. I'll nudge you when it's time." The nudge comes at the chosen hour. Its wording is not agreed yet: draft it in the friend's voice, use it, and add it to `docs/for-owner.md`.
- **Saving:** the chosen hour's fee minus the 5pm fee. Thursday 7pm is $14 − $5 = $9. The message always uses the user's own day, time and saving.
- **Closing the app:** the plan and a reminder on its way are kept, and so is the simulated time. "Start over" on the test control clears them.
- **Limit:** one nudge per plan, plus one reminder if the user asks for it.

## Sample data

Average fee in dollars. The range shown is 80% to 120% of it, rounded to whole dollars. Times at $10 or more are expensive and show in orange.

| Day | 4pm | 5pm | 6pm | 7pm | 8pm | 9pm | 10pm |
|---|---|---|---|---|---|---|---|
| Mon | 4 | 5 | 9 | 12 | 8 | 5 | 5 |
| Tue | 4 | 5 | 9 | 11 | 8 | 5 | 5 |
| Wed | 4 | 5 | 10 | 13 | 9 | 6 | 5 |
| Thu | 4 | 5 | 11 | 14 | 10 | 6 | 5 |
| Fri | 4 | 6 | 13 | 17 | 14 | 8 | 7 |
| Sat | 5 | 7 | 15 | 19 | 14 | 8 | 6 |
| Sun | 5 | 7 | 14 | 16 | 12 | 7 | 6 |

These numbers are invented. Never present them as real Grab prices.
