# ADR 0035: The website reminds while it is open

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0025](0025-installable-offline-web-app.md), [ADR 0034](0034-reminders-set-on-the-phone.md)

## Context

Only the Android app had reminders. A browser cannot set an alarm for later: a website that is
closed can only be woken by a push message, which needs a push service, a table of devices and a
scheduled job on a live server.

## Decision

- **The open page gives the reminders itself,** with the browser's notifications. With no tab open,
  none come. Push can be added later without changing the settings page.
- **The same three kinds as on the phone, all off at first:** daily (8 pm, or a chosen time), plans
  (9 am) and the end of a rest. The browser's permission is asked for when one is turned on.
- **Daily and plan reminders are looked up once a day, from their time on.** The page looks at the
  clock every 30 seconds, so one that was due while Meridian was closed or the computer slept still
  comes later that day. If the API cannot be reached, the next look tries again.
- **"Logged" is asked of the API** (`GET /v1/insights`): an activity done, or money, a workout or a
  metric dated today, from any device.
- **The rest alert is one timer for the whole rest,** because browsers slow down repeating timers in
  hidden tabs. It follows the workout saved on the device, so it works from every screen and tab.
- **Settings stay in the browser,** under `meridian-reminders`, with the checks already made that
  day, so neither a reload nor a second tab repeats one. Logging out removes them.
- **The service worker shows them** when there is one: Android's browsers allow nothing else.
  `pnpm dev` has none, so there the page does it.

## Consequences

- Adding an activity without doing it does not count as logging it. On the phone it does.
- Money in a currency other than the account's does not count, because insights leave it out. A
  recurring transaction recorded that day does count.
- Notifications need https or localhost. On the computer's own network address (`pnpm dev:lan`), the
  settings page says they are not available. On iPhones they need the installed app.
- Someone using both the website and the phone app can get the same reminder twice.
