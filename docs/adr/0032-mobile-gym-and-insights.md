# ADR 0032: Gym, Metrics and Insights in the mobile app

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0028](0028-mobile-offline-changes.md),
  [ADR 0029](0029-metric-goals-and-streaks.md), [ADR 0030](0030-gym-workouts-and-records.md),
  [ADR 0031](0031-more-tab-insights-and-motion.md)

## Context

The website has Gym, Metrics and Insights screens. The gym is where a phone is used most, often with
a poor connection, and metrics are logged every day, so the app needed all three.

## Decision

The screens follow the website's. The calculations (units, records, workout draft, periods,
comparisons, metric goals and streaks, chart scale) are copied and marked as copies. Only what differs on the phone is here.

- **The tabs are Today, Gym, Money, Metrics and Insights.** Five short text labels fit, so there is
  no More tab, and everything logged daily is one tap away. The labels stop growing at 1.3 times
  the normal text size, where they would be cut off; everything else follows the phone's setting.
  _Changed by [ADR 0033](0033-mobile-plans-projects-and-more-tab.md): Insights moved into a More tab._
- **The workout in progress is saved in AsyncStorage after every change,** under its own key,
  `meridian.workout-draft`. The query cache is saved up to a second late, which could lose the last
  set. Logging out, or anything else that forgets the saved data, removes it.
- **Finishing a workout joins the offline queue.** Editing and deleting workouts, templates and
  exercises need a connection, because they are rarely done mid-workout.
- **Logging and removing a metric's value joins the queue too.** A metric has one value per day, so
  a resend changes nothing and the last value typed wins. Adding, editing and deleting metrics need
  a connection.
- **Metrics steps through days like Today,** and every card logs the day shown. The website logs past
  days in a form per metric; one day for all cards is quicker on a phone. It goes back as far as the
  90 loaded days, and never forward.
- **Charts and motion use React Native's own `View` and `Animated`,** with no new library. Motion is
  off until the phone says that reduced motion is off. Each chart gives screen readers its values.
- **Short amounts ("50K") are formatted by hand,** because `Intl` compact notation is missing on
  older Android versions.
- **Insights refreshes each time its tab opens,** since any other tab may have changed its totals.
- **The rest timer vibrates only while the app is open.** An alert with the screen locked needs
  notifications, which come with push reminders.
  _Changed by [ADR 0034](0034-reminders-set-on-the-phone.md): it can now ring then too._

## Consequences

- A workout finished offline and later refused by the server is reported, but cannot be reopened:
  its draft is gone by then. The app checks the same limits first, so this should be rare.
- Today counts activities only; the website's progress ring counts logged metrics too.
- A change to a copied calculation must be made in both apps. Both copies have the same tests.
