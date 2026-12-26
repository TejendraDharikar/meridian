# ADR 0032: Gym and Insights in the mobile app

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0028](0028-mobile-offline-changes.md), [ADR 0030](0030-gym-workouts-and-records.md),
  [ADR 0031](0031-more-tab-insights-and-motion.md)

## Context

The website has a Gym screen and an Insights screen. The gym is where a phone is used most, often
with a poor connection, so the app needed both.

## Decision

The screens follow the website's. The calculations (units, records, workout draft, periods,
comparisons, chart scale) are copied and marked as copies. Only what differs on the phone is here.

- **The tabs are Today, Gym, Money and Insights.** There is no More tab until the app has a fifth
  screen.
- **The workout in progress is saved in AsyncStorage after every change,** under its own key,
  `meridian.workout-draft`. The query cache is saved up to a second late, which could lose the last
  set. Logging out, or anything else that forgets the saved data, removes it.
- **Finishing a workout joins the offline queue.** Editing and deleting workouts, templates and
  exercises need a connection, because they are rarely done mid-workout.
- **Charts and motion use React Native's own `View` and `Animated`,** with no new library. Motion is
  off until the phone says that reduced motion is off. Each chart gives screen readers its values.
- **Short amounts ("50K") are formatted by hand,** because `Intl` compact notation is missing on
  older Android versions.
- **Insights refreshes each time its tab opens,** since any other tab may have changed its totals.
- **The rest timer vibrates only while the app is open.** An alert with the screen locked needs
  notifications, which come with push reminders.

## Consequences

- A workout finished offline and later refused by the server is reported, but cannot be reopened:
  its draft is gone by then. The app checks the same limits first, so this should be rare.
- Metrics appear in Insights but are still logged on the website.
- A change to a copied calculation must be made in both apps. Both copies have the same tests.
