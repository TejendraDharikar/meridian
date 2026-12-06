# ADR 0025: Installable web app that works offline

- Status: Accepted
- Date: 2026-12-06

## Context

The owner wants to use Meridian on a phone without a connection, mainly to log activities and
spending. [MOBILE_APP_PLAN.md](../MOBILE_APP_PLAN.md) put offline logging in a native Expo app:
months of work, a new sign-in design and store accounts.

The web app is already shaped for offline use. Every signed-in screen loads its data in the browser
through TanStack Query, so a page's HTML is the same for everyone and the data can be kept on the
device separately. An installed web app also keeps the cookie sign-in and the `/v1` proxy exactly
as they are (ADR 0003, ADR 0012), which a native app could not.

## Decision

Offline support comes to the web app first, in steps:

1. **Installable app with an offline screen** (below).
2. **Offline reads:** TanStack Query's data kept on the device, so screens show the last loaded data.
3. **Client-made IDs on create endpoints**, contract first, so a retried save never makes a
   duplicate.
4. **Offline writes for Today and Money:** saves wait on the device and are sent in order when the
   connection returns.

Steps 2 to 4 record their decisions here or in their own ADR when they start.

### Step 1: installable, with an offline screen

- **Manifest and icons.** `app/manifest.ts` names the app, opens it full screen on Today and uses
  icons made from the brand mark: 192 and 512 px, a maskable 512 px for Android, and an Apple touch
  icon. The status bar colour follows the system theme.
- **A service worker built with Serwist** (`serwist`, `@serwist/turbopack`). It is the library the
  Next.js PWA guide points to for offline caching, and it supports Turbopack builds. The route
  `app/serwist/[path]/route.ts` bundles `src/service-worker/service-worker.ts` with the workspace's
  esbuild at build time and serves it as a static file, with the build's file list injected. A
  hand-written worker would have had to pull asset URLs out of the HTML to know what to keep.
- **What it keeps:** the build's JavaScript, CSS and fonts, the icons and the offline page, about
  1.3 MB, downloaded once per deploy. Each deploy's worker takes over at once and deletes the
  previous deploy's files.
- **What it never keeps: API responses.** No rule matches `/v1`, so the browser sends those requests
  as before and personal data never enters the worker's caches. An end-to-end test checks this.
- **Pages still need the network.** A page that cannot load shows `/offline` instead of the
  browser's error page. The address stays the same, and "Try again" reloads it. Pages are not kept
  yet, because without their data they would only show a load error. Step 2 changes this.
- **Production only.** The worker registers only in production builds, because in development it
  would serve stale code.
- **Tests.** Playwright blocks service workers in every spec except `offline.spec.ts`. Otherwise
  each test would download the whole app in the background.
- **Dependencies.** Serwist pulls in `@swc/core`, which it never calls. Its install script stays
  blocked in `pnpm-workspace.yaml`.

## Consequences

- The app installs from Chrome on Android (**Install app**) and from Safari on iPhone (**Share →
  Add to Home Screen**), and opens full screen on Today.
- After each deploy, installed phones download the changed files again in the background.
- iPhone has no background sync, and Safari can clear stored data for sites that are not on the
  home screen. Offline use (steps 2 to 4) is meant for the installed app.
- A theme picked in Settings does not change the status bar colour; only the system setting does.
- A native app remains the plan for push reminders, widgets and biometric unlock. The mobile plan is
  updated to match.
- Serwist and its build helpers are new dependencies. Confirm they are on Skillprompt's approved
  technology list, as the mobile plan already asks for Expo.
