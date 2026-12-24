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

## Test it

```sh
npx playwright install chromium   # first time only
npm test
```

The tests start their own server, so they can run while `npm run dev` is open. They check the app at 390×844 and 320×568. `npm run build` checks the types and makes a production build in `dist/`.
