# Price bodyguard

Nudges you before food delivery fees climb. Early prototype with invented sample prices. Not affiliated with Grab.

## Run it

Needs Node 22.12 or newer.

```sh
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. On a computer the app sits in a phone frame. On a phone-sized screen, 430 px or narrower, it fills the screen.

To try it on a real phone on the same Wi-Fi, run `npm run dev -- --host` and open the "Network" address on the phone.

### Open it on the web

The app is at https://jxboi.github.io/price-bodyguard/. Every merge to main updates it, through `.github/workflows/pages.yml`. This needs the repository's Pages source set to "GitHub Actions", under Settings, Pages.

### Skip the clock

The app runs on a simulated clock that starts on Thursday 24 December at 4pm. Use the test control to skip 15 minutes or to the next hour. It is beside the phone frame, or below it in a narrow window. On a phone, scroll down past the bottom of the app to find it. Reloading keeps the time, the area, your plans and the fees you added. "Start over" clears them all and goes back to Tampines on Thursday at 4pm.

### See what ordering early saves

Tap "Nudge me before it climbs". Under the bars is the usual fee for Thursday 7pm, and under that "Order before 6pm and save around $9." Pick other days and times to see both follow. At 9pm or 10pm waiting is fine, so the line about the saving goes. In Punggol, from Monday to Thursday, it says "Order before 7pm".

Skip to 5pm first and Thursday 7pm means next week. The line above the fee says so.

### See the nudge

Tap "Nudge me before it climbs", then "Nudge me", and skip to 5pm. The nudge appears on a simulated lock screen. Tap "Got it" and it replies, then the app comes back after 3 seconds.

Tap "Remind in 15 min" instead and skip 15 minutes to see the reminder at 5:15. Skipping straight to 6pm passes it by, because the fee has climbed.

Leave the nudge or the reminder unanswered and it stays until the fee climbs, at 6pm, or at 7pm in Punggol from Monday to Thursday. "Remind in 15 min" folds away 15 minutes before that, when a reminder would come too late.

Reload the page at any point, before the nudge or while a reminder is on its way, and it still comes.

When waiting is fine the nudge comes at the time you picked. Pick 10pm on the plan screen and skip hour by hour to 10pm.

### See your plans

Set a plan, then tap the line about it above the main button. "Your plans" lists what is coming, soonest first.

Set another plan for another day to hold both. The line shows the one just set, and after a reload the next nudge to come. Setting another time for the same evening changes that evening's plan.

### Change a plan

In "Your plans", tap a plan with an arrow, pick another day or time and tap "Change plan". The back arrow leaves it as it was. Move it to an evening that already has a plan and "Undo" at the bottom puts both back. A reminder has no arrow and only informs.

### Cancel a plan

In "Your plans", tap "Cancel" under a plan or a reminder. It glides away, and "Undo" at the bottom brings it back for 6 seconds. With nothing left, the app then goes back to the opening screen.

### Add the fee you see

Tap "Seeing a different fee?", the small grey line under the hours on the opening screen. On a small phone, scroll the hours up to find it. Move the slider and tap "Save fee". The line then says what you saw, and tapping it lets you change it, or take it back with "Remove fee". Skip to the next hour and you can add another. A fee belongs to the area it was seen in, so choose another area and the line offers to add one there. The fees are kept in the browser only, and do not change the forecast.

### Change area

Tap "Tampines" at the top of the opening screen and pick another area. Every usual fee is then the one for that area. Punggol climbs an hour later on Thursday, and Orchard is still expensive at 9pm on Friday. Plans already set keep the area they were set for, and while the app is on another area they say which one.

To see that, choose Bedok, set a plan and go back to Tampines. A pin with "Bedok" shows above the line about the plan, in "Your plans" and on the screen that changes it, and the nudge says "ordering at 7 tonight in Bedok".

The invented prices are in `docs/areas.md`.

### See it in the dark

Set the phone or computer to dark mode and the app follows, also while it is open. To try it without changing the phone, open Chrome's developer tools, press Ctrl+Shift+P (Cmd+Shift+P on a Mac), and pick "Emulate CSS prefers-color-scheme: dark".

### Try the forecast with your fees

No screen shows this. `src/forecast.ts` holds a rule for how the fees you add could shape the usual ones, tried on made-up weeks of fees:

```sh
npm test -- fees-in-forecast
```

What it showed is in `docs/decisions.md`.

## Test it

```sh
npx playwright install chromium   # first time only
npm test
```

The tests start their own server, so they can run while `npm run dev` is open. They check the app at 390×844 and 320×568. `npm run build` checks the types and makes a production build in `dist/`.
