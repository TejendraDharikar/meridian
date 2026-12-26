# ADR 0028: Offline reads and changes in the mobile app

- Status: Accepted
- Date: 2026-12-12
- Builds on: [ADR 0025](0025-installable-offline-web-app.md), [ADR 0027](0027-mobile-app-structure.md)

## Context

The website already shows the last loaded data offline and keeps Today's and Money's changes on the
device until they can be sent (ADR 0025, steps 2 to 4). The mobile app needed the same, with the
phone's own storage and network signals instead of the browser's.

## Decision

The app follows the website's design. The code is copied, not shared, and each copy is marked
(CLAUDE.md). Only what differs on the phone is listed here.

- **Connection state from NetInfo** (`@react-native-community/netinfo`), passed to TanStack Query's
  `onlineManager`. Only a definite "not connected" or "no internet" counts as offline: NetInfo
  reports "unknown" at first, and a wrong "offline" would hold changes back. **App focus from
  `AppState`**, so out-of-date screens refetch when the app returns to the front.
- **The query cache is saved in AsyncStorage** (`@react-native-async-storage/async-storage`) with
  TanStack Query's persister, under `meridian.saved-data`. It is private to the app but **not
  encrypted**, like the website's local storage (the owner's choice). The session stays in secure
  storage. Encrypting the saved data would need another library and a key in secure storage; it
  can come later if needed.
- **Same rules as the website:** kept 7 days without use, restored before any query runs, treated as
  out of date, dropped when the API contract changes, and forgotten on logout, when the session
  ends, and before any sign-in.
- **The contract hash comes from `app.config.ts`**, which hashes `openapi.yaml` at build time into
  `extra.apiContractHash`, read with `expo-constants`. The app gains `@types/node` for that file.
  A format number in `saved-data.ts` goes with it, raised when the app changes what it caches
  without a contract change.
- **The cache holds only plain JSON data.** It is saved as JSON, so a `Map` or `Date` would come
  back as something else after a restart. Lookups such as categories by ID are built on read with
  `select`.
- **Saved at once when the app goes to the background.** Android may end a background app at any
  time, and the usual save trails each change by up to a second.
- **Waiting changes:** adding, ticking, editing and deleting activities; adding, editing and
  deleting transactions. Offline,
  the form closes at once and the change waits with the saved data. Changes go one at a time, in
  the order they were made. A dropped connection is retried by itself 3 times; the server's "no"
  is not retried. Phone-made IDs make a resend safe, and a delete the server no longer has counts
  as done.
- **Screens lay waiting changes over the loaded data** instead of editing the cache, so a refetch
  never wipes one and a refused one simply disappears. Money's totals wait for the server.
- **Both screens say how many changes are waiting,** and a change the server later refuses is
  shown, with the screen it came from, until dismissed.
- **Every other change needs a connection.** Mutations default to `networkMode: "always"`, so
  offline they fail at once instead of waiting silently. Sign-in, for example, says it could not
  reach Meridian.

## Consequences

- A change made offline can be refused later, for example when the entry was deleted on another
  device. The user learns this from the notice, not from the form.
- Tests fake AsyncStorage with a `Map` and use the NetInfo package's own Jest mock. TanStack Query's
  timers are unref'd in tests, so the day-long memory of finished changes does not keep Jest
  running.
- Changes added later join the same queue. Moving an entry to another day or month is not on the
  phone yet, so the phone's copies of the overlay helpers leave that case out.
