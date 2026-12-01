# Mobile app plan

How Meridian could reach phones. Nothing here is built yet. When work starts, the decisions go into
an ADR in `docs/adr/`, and this file is updated to point at it.

Store fees and rules were written down on 2026-11-29. Check them before starting.

## Recommendation: installable web app first, native app second

| Option                                         | Effort | Verdict                                                                                                                                                                            |
| ---------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Installable web app (PWA)**               | Days   | **Do first.** The site already works on phones (the e2e tests run a phone project). An icon on the home screen covers most of what people want.                                    |
| **2. Native app with Expo (React Native)**     | Months | **Do second**, once push reminders, home-screen widgets or offline logging are worth paying for. It's TypeScript and React, like the web app, and it can share the contract types. |
| Wrap the website in a native shell (Capacitor) | Weeks  | Skip. It looks like an app but behaves like a website, and still needs the store work of option 2.                                                                                 |
| Fully native (Swift and Kotlin)                | Most   | Skip. Two new languages and two codebases for one person to maintain.                                                                                                              |

## Phase 1: Installable web app

The website becomes installable, with its own icon, opening full screen without browser bars.

- Add a web app manifest (`apps/web/src/app/manifest.ts`): name, colours from the theme tokens, and
  icons made from `docs/brand/meridian-mark.svg`.
- Add a small service worker that caches the app shell, so the app opens instantly and shows a clear
  "You're offline" screen instead of a browser error. Data stays online-only in this phase.
- Point the "Add to Home Screen" hint at phone users once, after they've logged a few entries.

Done when the app installs on Android (Chrome) and iPhone (Safari), opens full screen, shows the
offline screen without a connection, and the accessibility tests still pass.

## Phase 2: Native app with Expo

What justifies a native app, in order of value:

1. **Push reminders:** "You haven't logged today", "Plan due tomorrow". These are a premium feature
   in [PRICING_PLAN.md](PRICING_PLAN.md).
2. **Quick add from anywhere:** a home-screen widget or share target ("spent 450 on momo") that goes
   straight to AI quick add, from [AI_ROADMAP.md](AI_ROADMAP.md).
3. **Offline logging:** entries saved on the phone and sent when the connection returns.
4. **Biometric unlock** (fingerprint or face) for the money screen.

### Where it lives

- A new workspace, `apps/mobile`, in the same monorepo, built with Expo and Expo Router.
- It uses the generated types from `packages/contract`, so a contract change breaks the mobile build
  just as it breaks the web build. Contract first still applies.
- Shared code that is truly platform-neutral (zod form schemas, money formatting, dates) moves to a
  `packages/shared` workspace, but only when it's needed a third time, as the DRY rule says.
- UI components are not shared. Web and native components differ too much to share well.

### The big decision: how the app signs in

Today's design is built for a browser, and a native app cannot use it as is:

- Sessions live in **httpOnly cookies** (ADR 0003).
- The API **refuses calls that don't come through the website**, using a secret that only the
  website's server holds (ADR 0012). A secret built into an app can be extracted, so the app cannot
  carry it.

Options, to settle in an ADR before writing mobile code:

| Option                                                                                 | Notes                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Mobile calls the website's `/v1` proxy, with tokens instead of cookies (likely)** | The website's server adds the origin secret, as it does for the browser. Login and refresh return tokens in the response body for the app, stored in the phone's secure storage (Keychain or Keystore). The API accepts `Authorization: Bearer` alongside the cookie. |
| B. A separate public API entrance for the app                                          | Needs another way to stop abuse, such as app attestation (App Attest, Play Integrity). More moving parts.                                                                                                                                                             |

Either way:

- The refresh token stays single-use and rotating, as it is today.
- Logout and password reset revoke mobile sessions too. This already happens, because revocation
  works per token.
- **Rate limits per IP need a second look:** many phones on one mobile network share a single IP
  address, so the sign-in limit could block unrelated people. Consider limiting per account as well
  as per IP.

### Offline logging

- New entries are stored on the phone and sent in order when online. Each entry carries an id made
  on the phone, so a retry never creates a duplicate. The API needs to accept a client-made id (or
  an idempotency key) on create.
- Edits and deletes made offline: start with "last write wins" and show a note when the server's
  copy was newer. Decide this in the ADR.

### Push notifications

- Expo's push service, which forwards to Apple and Google.
- A `PushDevice` table (user, token, platform, last seen) and a scheduled job that sends reminders.
  The reminders run on the API's schedule, like the nightly backup.
- Every reminder type can be switched off in settings, and the Kathmandu time zone default applies.

### Payments inside the app

Store rules usually require Apple's and Google's own billing for subscriptions bought inside the app,
with a 15–30% fee. Plan for that in [PRICING_PLAN.md](PRICING_PLAN.md), or let people subscribe on
the website, where the stores allow it. Check the current rules for Nepal first.

### Testing and release

- Unit and component tests with the same tools as the web app where possible.
- One end-to-end flow per main screen (as CLAUDE.md asks for the web), with Maestro, against the
  same throwaway API and Mailpit setup the Playwright tests use.
- Builds and store uploads with Expo's build service (EAS), started by hand like the production
  deploy.
- Store accounts: Apple Developer Program (yearly fee) and Google Play Console (one-time fee).
- Release to a small test group first (TestFlight, Play internal testing).

## Before starting Phase 2

- [ ] Phase 1 is live, and users are asking for reminders or offline use.
- [ ] Confirm Expo and React Native are on Skillprompt's approved technology list.
- [ ] Write the ADR for mobile sign-in (option A or B above) and get it approved.
- [ ] Add client-made ids or idempotency keys to the create endpoints, contract first.
- [ ] Create the Apple and Google developer accounts.
- [ ] Prepare store listings: screenshots, a privacy policy, and the data-safety answers both stores
      ask for (Meridian stores financial data, which the forms ask about).

## Open questions

- iPhone and Android at the same time, or Android first? Android is the larger market in Nepal.
- Should the money screen require biometric unlock by default?
- How long should offline entries be kept on the phone if they cannot be sent?
