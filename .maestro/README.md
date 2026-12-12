# Simulator tests and walkthrough reports (QA1)

**Status:** In use since 2026-11-29 (D-037, handoff #07). The Builder runs these flows on the iOS Simulator for every client PR that changes what's on screen; the owner reviews the walkthrough report instead of doing the phone test.

## Run

```bash
bin/e2e --task C4 home plan
```

It prints the report's path: `test-runs/<date>-<task>/REPORT.html` (gitignored, with the screenshots and videos next to it). Open it in a browser.

## Before a run

1. **Tools (once):** Maestro and a JDK from Homebrew, plus ffmpeg. `bin/e2e` uses Homebrew's `openjdk@17` unless `JAVA_HOME` is set.
   ```bash
   brew install openjdk@17 ffmpeg
   brew tap mobile-dev-inc/tap && brew install mobile-dev-inc/tap/maestro
   ```
2. **The app on the simulator:** build the development build for the iPhone 16 simulator (Xcode: `ios/bbclient.xcworkspace`, destination iPhone 16, ▶; or `xcodebuild … -sdk iphonesimulator`) and leave the simulator booted. Another simulator: `E2E_SIMULATOR="iPhone SE (3rd generation)" bin/e2e …`.
3. **Servers:** Rails (`bin/rails server -b 0.0.0.0` in `bb-server`) and Metro (`npx expo start`).
4. **The test user:** exists only in Kinde's Development environment (D-055, separate Kinde development environment). Its email goes in `.env.local` as `E2E_USER_EMAIL` (gitignored; never in the repo, logs or reports). The owner signs in once on the simulator (Kinde sign-in is email code only). Flows never sign in or clear the app's state. If the session has expired, `bin/e2e` stops before resetting anything and asks for a new sign-in.

## What a run does

1. Checks the simulator, Rails, Metro and that the app is signed in (`_signed-in.yaml`).
2. `demo:reset` and `demo:seed` for the test user. The server refuses both outside development and for any account that isn't a demo account (`Demo::Account`).
3. Per flow: puts the account in the flow's demo state (`"state"` in `<flow>.notes.json`, via `demo:home_state[...]`), reads the figures the screen should show from the server's own services (`expected.rb`), records the screen, and runs `<flow>.yaml` with those figures. So every run checks the screen against the server, on any date.
4. Writes `REPORT.html` (`scripts/e2e-report.mjs`): summary, videos, flow map, one card per screenshot (what the test did, what to notice, the endpoint and service underneath, the spec section), observations, a "try it yourself" checklist and the simulator's limits.

## Files

| File | What it is |
|---|---|
| `<flow>.yaml` | The Maestro flow. Each `takeScreenshot: NN-name` becomes a step card. |
| `<flow>.notes.json` | The flow's demo state and its step cards; `{{KEY}}` is filled from `expected.rb`. |
| `expected.rb` | The figures per flow, read from the server for the test user. |
| `_signed-in.yaml` | The sign-in check run before anything is reset. |
| `smoke.yaml` | The setup check: Maestro can launch the development build. |

## Adding a flow

Write `<flow>.yaml` (find elements by their visible text or accessibility label; add a `testID` or label in the app only when there's no other way), `<flow>.notes.json` with one step per screenshot, and its figures in `expected.rb`. A flow must pass twice in a row from a fresh reset before it counts.
