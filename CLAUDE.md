# Price bodyguard

A phone web app that nudges Grab Food users in Singapore before delivery fees climb. The name is a placeholder.

## Read before you work

- `docs/vision.md`: who it is for and what it must never be. Read before planning or adding a feature.
- `docs/design.md`: look, wording and motion. Read before touching anything a user sees.
- `docs/first-slice.md`: scope, behaviour and sample data for the current build. Read before building or testing.
- `docs/mockups/`: the approved screens. Match them.
- `features.json`: what is done and what is next.
- `docs/roadmap.md`: what comes after the first slice. Read when every feature passes or is blocked.
- `docs/decisions.md`: choices already made and why. Read before reopening one.

## How work gets done

Three roles, each in a fresh thread or subagent, so nobody grades their own work.

1. **Builder** takes the first feature in `features.json` with status `failing` and builds only that. It commits and says how to see it running.
2. **Verifier** uses the `verifier` skill on the running app. Only the verifier changes a feature's status to `passing`.
3. **Judge** uses the `judge` skill once every feature on a screen passes. Its findings go back to the builder.

One builder at a time. Repeat until every feature passes and the judge approves every screen.

Feature descriptions and checks in `features.json` are the contract. If one looks wrong, correct it only to match the vision or design rules, and log the change in `docs/decisions.md`.

## Work without approval

The owner has asked not to be asked for approval. Decide, log the choice and reason in `docs/decisions.md`, and keep going. Merge to main once the verifier passes a feature.

- **The docs conflict or leave a gap:** pick the option closest to the vision, log it, continue.
- **Stuck:** after three failed tries at the same check, or three rejections of the same thing by the judge, set the feature's status to `blocked`, add what you tried to `docs/for-owner.md`, and take the next feature.
- **All features pass or are blocked:** take the next item in `docs/roadmap.md`, write its features and checks into `features.json` as `failing`, and continue.
- **The roadmap is finished:** stop and report. Do not invent work to fill the time.

Some things stay outside this build, whatever the reason: spending money, creating accounts, using secrets, collecting real people's data, scraping or automating Grab, publishing the app, and force-pushing or deleting history. When work needs one of these, build as far as sample data allows, note the need in `docs/for-owner.md`, and move on.

A decision belongs to the owner only when a wrong guess would change what the product is or could not be undone. Put it in `docs/for-owner.md`, message the owner once with your recommendation, and carry on with other work while you wait.

## Keep the repo true

- `README.md` always has the commands to run and test the app.
- When the owner corrects something, change the doc that owns that rule, so it is written in one place.
