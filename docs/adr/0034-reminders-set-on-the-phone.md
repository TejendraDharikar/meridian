# ADR 0034: Reminders are set on the phone

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0032](0032-mobile-gym-and-insights.md),
  [ADR 0033](0033-mobile-plans-projects-and-more-tab.md)

## Context

The app had no notifications. [The mobile plan](../MOBILE_APP_PLAN.md) meant to send them from the
API through a push service, which needs a Google project, a table of devices and a scheduled job.
The reminders wanted first need none of that: the phone already knows the plans, the rest timer and
what was logged on it.

## Decision

- **The phone sets its own alarms** with `expo-notifications`. They work offline and cost nothing to
  run. Push can still be added for things only the server knows.
- **There are three kinds, all off at first:** a daily reminder when nothing was logged (8 pm, or a
  chosen time), plans (9 am on the day one starts and the day before it ends), and the end of a rest
  between sets. Android's permission is asked for when the first one is turned on.
- **The daily reminder is 14 single alarms, not a repeating one,** so today's can be left out once
  something is logged. Each opening of the app sets them again.
- **"Logged" means a save made on this phone,** including one waiting offline. Deleting does not
  count.
- **The rest timer uses Android's alarm-clock alarms.** Some phones hold back ordinary ones by
  minutes to save battery. They need the "Alarms & reminders" permission
  (`SCHEDULE_EXACT_ALARM`), which the user gives in Android's settings; without it the alert still
  comes, but maybe late. `USE_EXACT_ALARM` needs no asking, but Google Play allows it only for apps
  that are mainly alarms, timers or calendars.
- **Settings stay on the phone,** under `meridian.reminders`. Logging out removes them and cancels
  every alarm.
- **Reminders are open to everyone** until paid plans exist, like budgets
  ([ADR 0018](0018-monthly-budgets-per-category.md)).

## Consequences

- Something logged only on the website does not stop that evening's reminder on the phone. Plans
  changed there update their reminders the next time the app is opened.
- After two weeks without opening the app, the daily reminders stop.
- Expo Go 58 cannot create notification channels
  ([expo/expo#53907](https://github.com/expo/expo/issues/53907)). There, alarms use the library's own
  channel. A real build gets "Reminders" and "Rest timer", which can be silenced separately in
  Android's settings.
