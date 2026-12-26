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
2. **Offline reads:** TanStack Query's data kept on the device, so screens show the last loaded data
   (below).
3. **Client-made IDs on create endpoints**, contract first, so a retried save never makes a
   duplicate (below).
4. **Offline writes for Today and Money:** saves wait on the device and are sent in order when the
   connection returns (below).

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

### Step 2: offline reads

- **The query cache is saved on the device** with TanStack Query's own persister
  (`@tanstack/react-query-persist-client`, `@tanstack/query-async-storage-persister`). It goes in
  local storage under `meridian-saved-data`, at most once a second, and is restored on the next
  visit before any query runs. Local storage holds this data easily (far under its 5 MB limit).
- **Restored data counts as out of date.** It is only the last copy the device saved, and saving
  trails each change by up to a second. Screens show it at once and fetch it again whenever there
  is a connection, so a reload never passes an older copy off as current.
- **Kept for 7 days without use** (the owner's choice). Every save renews it, so regular use keeps
  it, and a week without opening the app drops it. The queries' `gcTime` is the same 7 days, so an
  unused query is not dropped from the saved copy sooner.
- **Dropped when the API contract changes.** `next.config.ts` puts a hash of `openapi.yaml` into
  the bundle as the saved copy's version. Data saved in an older shape is never shown to code that
  expects the new one.
- **Emptied on logout, on account deletion, when a session expires, and before any login**, so a
  shared phone never shows one person's data to the next. Clearing the cache removes its queries
  one at a time, and each removal saves the cache. Those saves leave every query out; otherwise
  they would write the rest back after the copy was removed. An empty copy is all that remains.
- **Offline, queries pause.** TanStack Query assumes it is online until an event says otherwise, so
  the app sets its starting state from `navigator.onLine`. An app opened without a connection then
  shows saved data instead of retrying and failing.
- **Screens say what they cannot show.** A banner says the data is what's saved on the device and
  that changes need a connection. Anything with no saved copy says "Not saved on this device yet"
  instead of loading forever, and with no saved account the offline screen shows.
- **Changes fail at once offline** (`networkMode: "always"` for mutations), so the form shows its
  error and keeps what was typed. Step 4 replaces this with a queue.
- **The signed-in pages are kept too.** Today and Money now read `?date=`, `?month=` and `?view=` in
  the browser, so all six signed-in pages are static: the same for everyone and free of personal
  data. The worker keeps them and answers any address of a kept page from the device, whatever its
  query, except Next's own data requests (marked `_rsc`), which must never get a page back. After a
  deploy, pages update from the next page load, once the new worker has taken over.
- **Known limit:** on a connection that is up but too weak to work, the browser still reports
  online. Requests then fail after their retries and screens show their usual load error.

### Step 3: device-made IDs, so a retried save is saved once

A save can reach the server while its answer is lost on a weak connection. The device then retries
and, with server-made IDs, saves the entry twice.

- **The device may send the ID.** `createActivity` and `createTransaction` take an optional `id`,
  a lowercase UUID v7, so lists still sort by creation time. Without one, the server makes the ID
  as before. The website does not send one yet; step 4's queue will.
- **Only Today and Money.** Those are the screens step 4 makes work offline. Other create endpoints
  get the field when something needs it.
- **Device IDs over an idempotency key.** With its own ID, the device can show, edit or delete an
  entry made offline before the server has seen it. A key would need a table of stored answers
  and still leave the device without the entry's real ID.
- **What a retry gets back:**
  - an ID this user saved before: **200** with the saved entry, unchanged. The first save wins and
    the retry's body is not compared, because edits go through `PATCH`;
  - an ID another account uses, or a deleted transaction's: **409**, so a retry cannot bring a
    deleted transaction back;
  - an ID in another format: **400** from the contract.
- **Simultaneous retries.** The ID is the primary key, so the database lets exactly one insert
  through. The others look the entry up and answer 200 (`apps/api/src/services/create-once.ts`).
- **The saved entry is looked up before the body is checked,** so a retry still succeeds if the
  body no longer passes, for example after its category was deleted.
- **Known limit:** activities are deleted outright. If an activity is deleted on another device
  between a lost answer and its retry, the retry saves it again. That needs both within seconds,
  so there are no tombstones for it.

### Step 4: offline writes for Today and Money

Adding, editing, ticking and deleting activities and transactions work offline. Moving unfinished
activities, routines and every other screen still need a connection, as the offline notice says.

- **Saves are TanStack Query mutations that pause offline.** Each kind of save is registered as a
  mutation default (`apps/web/src/lib/offline-writes.ts`), so one restored after a reload still
  knows how to send itself. All of them share one scope, so they run one at a time in the order
  they were made: "add, then edit" never reaches the server as "edit, then add".
- **They are kept with the saved data** from step 2, and resumed once it is restored. The copy is
  written at most once a second, and at once when the page is left (`pagehide`), so closing the app
  right after a change does not lose it.
- **A save on its way when the page is left is kept as waiting** and sent again on the next visit.
  Its answer may never have arrived. Sending twice is safe: a new entry carries its device-made ID
  (step 3), an edit sets the same values again, and a delete treats 404 as done.
- **Screens lay waiting saves over the server's data** instead of writing them into the cache.
  The cached data stays exactly what the server sent, and a save the server refuses simply drops
  out of the overlay. Waiting rows say "Waiting to send".
- **Retries:** a dropped connection is retried up to 3 times; the server's "no" is not retried.
- **Refused saves are shown, not lost silently.** A save queued offline that the server later
  refuses appears in an app-wide notice naming the screen and the reason, until dismissed.
- **A bar counts the changes still waiting,** and logging out with changes waiting asks first:
  logging out deletes them from the device.
- **Last write wins.** An edit made offline replaces whatever the server has, even if another
  device changed it in between. There is no "the server's copy was newer" note yet; it comes when
  two devices editing the same entry offline is a real problem.
- **Known limits:**
  - A deploy that changes the API contract drops the saved data, waiting saves included (the
    buster from step 2). Saves made offline just before such a deploy are lost.
  - When the session has expired, the saved data is cleared on the next call, waiting saves too.
  - A save sent online whose connection then drops is retried, but is not marked as queued, so a
    later refusal shows on its form only while the form is open.
  - Money's totals and budgets change only once the server has the transaction.

## Consequences

- The app installs from Chrome on Android (**Install app**) and from Safari on iPhone (**Share →
  Add to Home Screen**), and opens full screen on Today.
- After each deploy, installed phones download the changed files again in the background.
- iPhone has no background sync, and Safari can clear stored data for sites that are not on the
  home screen. Offline use (steps 2 to 4) is meant for the installed app.
- A theme picked in Settings does not change the status bar colour; only the system setting does.
- Changes made offline on Today and Money stay on the device until they are sent, and are lost if
  the person logs out first (they are warned) or a contract change is deployed meanwhile.
- Personal data now stays on the device for up to 7 days after the app was last used. Anyone with
  the unlocked phone or browser profile could read it there. Logging out removes it.
- A native app remains the plan for push reminders, widgets and biometric unlock. The mobile plan is
  updated to match.
