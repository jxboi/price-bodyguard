# Design rules

How the app looks, reads and moves. The judge checks every screen against this page. The approved screens are in `docs/mockups/`.

## The rules

1. **Informative beats minimal.** Show the fee right now first, then every hour of the evening with its likely range. Keep useful numbers visible.
2. **Never overwhelming.** One big answer comes first, then the details in a calm list.
3. **Let the design say it, not text.** Assume the user is smart. Leave out labels for what the numbers already show, and anything the phone already shows, such as the time. For emphasis, use the smallest visual change that works.
4. **No alarm words.** The app nudges, it does not warn. Write the way a friend would talk.
5. **Clean edges.** Text on the left and right edges lines up all the way down the screen. Short messages fit on one line, on small phones too.
6. **Smooth transitions.** Every change glides, nothing snaps: moving between screens, picking a day or time, bars and markers changing, the nudge appearing and leaving.
7. **One job per screen.** A new task gets its own page and is never squeezed into an existing one. The opening screen is for a quick glance.

## Motion

Starting values, to be tuned on a real phone.

- Moving to the next screen slides forward. Going back slides the other way.
- Bars and price markers move from their old value to the new one.
- Changes take about 200 to 300 milliseconds.
- Motion always shows what changed.
- If the phone is set to reduce motion, use a simple fade or no animation.

## Colour

The app follows the phone's setting. Light is the default look, and there is no switch for it in the app. The dark background is a warm near-black, the light one turned down, and never navy.

| Colour | Light | Dark | Use | In `src/styles.css` |
|---|---|---|---|---|
| Background | #FBF8F3 | #1A1714 | Background | `--background` |
| Text | #1B2A3A | #F3EDE2 | Text | `--text` |
| Grey | #57606A | #ACA59A | Labels and unselected days | `--grey` |
| Teal | #0E6E6E | #4FB0A8 | Cheap times, the selected day, the main button | `--teal` |
| Orange | #E8842C | #E8842C | Expensive times only | `--orange` |
| Line | #E6E0D6 | #322D27 | Row dividers | `--line` |
| Track | #E9E4DA | #39342D | Behind the range bars | `--track` |
| Chip | #EFEAE0 | #2E2A25 | "Sample prices" chip | `--chip` |
| Nudge | #F4F6F9 | #262B33 | The nudge on the phone's lock screen | `--nudge` |
| Nudge text | #14202E | #F1F4F8 | Its words | `--nudge-text` |
| Nudge grey | #56626F | #A9B2BE | How long ago it came | `--nudge-grey` |
| Nudge line | #D9DFE6 | #414853 | Around its buttons | `--nudge-line` |

Words on teal take the background colour. The lock screen's picture stays the same in the dark.

Font: the phone's system font, with Inter as the fallback.

## Wording

- **Opening screen:** "Good time to order. Climbs around 6pm."
- **Opening screen, when it gets cheaper later:** "Worth waiting. Drops around 9pm."
- **Opening screen, when no change is coming:** "Good time to order."
- **Opening button:** "Nudge me before it climbs", with no icon.
- **Opening button, once the evening's nudge time, 5pm, has come:** "Nudge me next time".
- **Line above the opening button:** "Ordering later? I'll remind you in time."
- **The same line, when a plan is set:** "Thursday 7pm. I'll nudge you at 5pm.", or "Thursday 10pm. I'll nudge you then." when waiting is fine.
- **The same line, with more than one plan:** the plan just set, then the next nudge to come once the app is opened again.
- **The same line, while a reminder is on its way:** "I'll nudge you again at 5:15pm."
- **Plan screen, when today's nudge time has gone:** "I'll nudge you at 5pm next Thursday."
- **Plan screen heading:** "When are you ordering?"
- **Plan screen, under the price:** "Order before 6pm and save around $9.", only when ordering early saves money. The hour is when the fee climbs.
- **Plan button:** "Nudge me", with a thin outline bell.
- **Nudge:** "Hey, ordering at 7 tonight, right? Delivery's about to get expensive. Order before 6 and you'll save around $9." Buttons: "Remind in 15 min" and "Got it".
- **After "Got it":** "Nice. Enjoy your dinner."
- **After "Remind in 15 min":** "Sure. Back at 5:15."
- **Reminder:** "Me again. The fee climbs around 6. Order before then and you'll save around $9." Button: "Got it".
- **Nudge, where the fee climbs later than 6pm:** "Hey, ordering at 7 tonight, right? The fee climbs around 7. Order before then and you'll save around $7." The reminder: "Me again. The fee climbs around 7. Order before then and you'll save around $7."
- **A plan for another area than the one in use:** a pin and the area's name, such as "Bedok", beside the plan's usual words. The nudge says "Hey, ordering at 7 tonight in Bedok, right?" and the reminder "The fee climbs around 6 in Bedok."
- Times inside the app always show am or pm. A nudge can leave it out when "tonight" makes it clear.

## Tried and dropped

The owner rejected these. Bring one back only if the owner asks.

- Week grid of coloured boxes: overwhelming, not sleek.
- "Cheapest" label and "save around $9" on the opening screen: people can already see it.
- Clock time at the top, and a dot under today: redundant.
- Weekday and weekend tabs: Monday and Friday are not the same.
- Dark navy background: replaced by the light one.
- Blue accent: looked like a default.
- "What's it for?" field: redundant.
- "Open Grab" and "Not tonight" buttons: the app informs, and the user decides what to do next.
- "Add the fee you see" under the big price: it asked for help before the app had helped.
- A fee slider that opens on the opening screen: it turned a glance into a form.
- "Or eat at 9pm" on the plan screen: nobody planning dinner at 7 wants supper at 9.
- "Or pick it up yourself, no delivery fee": redundant, everyone knows it.
- "When are you eating?": the fee depends on when the order is placed.

## References for polish

Apple's design guidelines come first, for clarity and restraint. Airbnb is the reference for warmth. Netflix is the reference for one clear recommendation. Learn from what makes them good and keep our own look.
