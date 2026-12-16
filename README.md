# Budget Buddy: the app 🐿️

The Expo / React Native app for **Budget Buddy**, a budgeting app that turns the bank exports you already have into a realistic plan, with an AI coach that helps you keep it, one week at a time.

**Everything shared lives in the server repo, [budget-buddy-server](https://github.com/itsgivingchaotica/budget-buddy-server):** the project overview, product specs and screen designs (`docs/product/`), decisions, architecture, progress log and evals. This README covers the app only.

| Home | Activity → Review | Plan | Coach |
|:---:|:---:|:---:|:---:|
| <img src="screens/readme/01-home.png" width="200" alt="Home: left to spend this week, bills due, goals"> | <img src="screens/readme/02-review.png" width="200" alt="Activity Review: merchants the AI was unsure about, one pick per merchant"> | <img src="screens/readme/03-plan.png" width="200" alt="Plan: the month's everyday budgets against spending"> | <img src="screens/readme/04-coach.png" width="200" alt="Coach: a goal question answered from the app's own numbers, with its source"> |

<sub>iOS Simulator (iPhone 16), synthetic demo data.</sub>

## What's in the app

| Screen | What it does |
|---|---|
| **Welcome** | Sign in or create an account (Kinde's hosted pages). Every sign-in lands on Home; with no plan yet, its card starts the set-up. |
| **Make a plan** (onboarding, 4 steps) | Add accounts and import CSV exports; five short questions and up to two coach follow-ups; a few merchants the app wasn't sure about; the coach's draft plan to adjust and approve. Progress is saved after every answer. |
| **Home** | Left to spend this week (with the details behind it), bills due in the next 7 days, goal progress. |
| **Plan** | The month: budgets against spending, bills (mark paid), goals with what-if extra payments. |
| **Activity** | Accounts, CSV import with duplicate and bad-row reporting, transactions, Review for uncertain categories (one pick teaches the merchant, with Undo), transfer matching, and a "By coach" filter for rows the AI categorized. |
| **Coach** | Questions about your money in plain words; every figure is checked against the app's own numbers and the sources are listed under each answer. |

**Screens do no maths.** Every figure comes from the API; the app only rounds for display (`utils/money.ts`, always against the user: what's left rounds down, overspending rounds up).

## Where it runs (M3)

- **On iPhones through TestFlight:** the owner, a few invited testers (each added by hand; sign-up is closed), and a demo account for reviewers whose data resets every night. Built by EAS Build from the `production` profile ([below](#production-build-for-testflight-ios1)).
- **Against the production API:** CloudFront in front of one small AWS server (Rails, Postgres), with Kinde Production for sign-in. The app holds no secrets: its `EXPO_PUBLIC_*` values (API address, Kinde domain and client ID) are public by design, and sign-in uses PKCE.
- **Privacy:** the privacy note is in the app (Welcome, and Account → Your privacy) and at [`PRIVACY.md`](PRIVACY.md).
- Architecture diagram, runbook and operations: the server repo's README ("Running in production") and `docs/DEPLOYMENT.md`.

## Stack

Expo SDK 54 (New Architecture) · React Native 0.81 · TypeScript · expo-router (file-based routes in `app/`) · Zustand · NativeWind 4 · Kinde auth · Jest (jest-expo) · Maestro for simulator walkthroughs.

All API calls go through one axios instance in `utils/api.ts`, which adds the Kinde access token, refreshes once on a 401 and otherwise sends the user to sign in. Pre-MVP screens are frozen in `legacy/` and aren't routes.

## Run it

<!-- Verified 2026-12-01 in fresh clones on the dev Mac: bundle install, db:create db:schema:load db:seed, 716 server tests; npm ci, tsc:check (48), 166 client tests. Not yet tried on a second machine. -->

You need Node 22, npm (not yarn or pnpm: the Kinde SDK relies on npm `overrides`), Xcode, and the [server](https://github.com/itsgivingchaotica/budget-buddy-server) running with `bin/rails server -b 0.0.0.0`.

```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_API_BASE_URL (your Mac's LAN IP, with the /api/v1 prefix) and the EXPO_PUBLIC_KINDE_* values
```

App variables (names only): `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_KINDE_APP_DOMAIN`, `EXPO_PUBLIC_KINDE_CLIENT_ID`, `EXPO_PUBLIC_KINDE_AUDIENCE`, `EXPO_PUBLIC_KINDE_ALLOWED_CALLBACK_URL`, `EXPO_PUBLIC_KINDE_LOGOUT_REDIRECT_URL`. Use the Development environment's Kinde values: its sign-ins work only with a development server (D-055). Kinde redirects use `budget-buddy-scheme://kinde_callback` and `budget-buddy-scheme://kinde_logout`.

**On an iPhone** (a development build; Expo Go only runs the newest SDK):

1. `npx expo prebuild` (with CocoaPods installed), then open `ios/bbclient.xcworkspace` in Xcode, pick your phone and press Run.
2. `npx expo start -c`, then open the app on the phone (don't scan the QR code).
3. The Mac's LAN IP is baked into debug builds: if it changes, update `EXPO_PUBLIC_API_BASE_URL` and rebuild.

**On the simulator:** `npm run ios` (or build from Xcode with a simulator selected), then `npx expo start -c`.

**Demo data:** use the server's `bin/rails demo:*` tasks (synthetic data, demo accounts only); see the server README.

### Production build for TestFlight (IOS1)

Built and signed by EAS Build (free plan: 15 iOS builds a month, low-priority queue), then sent to TestFlight with EAS Submit. Nothing here changes the Xcode development build above.

- `eas.json`'s `production` profile sets `APP_VARIANT=production` (bundle ID `dev.siobhan-ebert.budgetbuddy`; every other build keeps `app.budgetbuddy.mvp.dev`) and reads the app values from the Expo project's **production** environment. EAS keeps the build number and adds one per build; the version is `app.config.ts`'s.
- The production values are never in this repo or in `.env` (which is never uploaded). The names a production build needs are listed at the end of [`.env.example`](.env.example); set each once with `npx eas-cli@latest env:set production --visibility plaintext --name <NAME> --value "<value>"` (`env:create` is deprecated). Production values only: the CloudFront address with `/api/v1`, and Kinde **Production**'s domain, client ID and audience.
- `ITSAppUsesNonExemptEncryption` is `NO` (standard HTTPS only), so builds aren't held as "Missing Compliance".

```bash
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production --latest
```

Privacy policy URL (TestFlight test information): this repo's [`PRIVACY.md`](PRIVACY.md), the same text as the in-app note; a test fails if they differ.

Testers: the owner is the only internal tester; external groups "Testers" (2–3 people) and "Reviewers" get builds after Apple's beta review (D-053, no web demo in M3).

## Tests and checks

```bash
npm run test:ci      # Jest, one run (as CI does)
npm run tsc:check    # TypeScript: fails if errors rise above tsc-baseline.json (48), in total or per file
npm run lint
```

At the end of M2: 166 tests. Test files live in `__tests__/` and `utils/__tests__/`, never in `app/` (expo-router would make them routes). GitHub Actions runs `npm ci`, the type check and the tests on every push and pull request; nothing calls the AI.

**Simulator walkthroughs (QA1):** `bin/e2e <flow>…` resets demo data for a test account, runs Maestro flows on the iOS Simulator and writes a walkthrough report (video, a card per step, the endpoint and service behind each figure, expected figures read from the server). Setup and flows: [`.maestro/README.md`](.maestro/README.md).

**Timed first run (Q1):** **4:51 from sign-in to an approved plan, one hand-timed run on a real iPhone, demo data** (target: under 5 minutes). Automated in the simulator, from app launch, through the real file picker: 4:59 and 5:03 (iPhone 16), 5:06 (iPhone SE).
