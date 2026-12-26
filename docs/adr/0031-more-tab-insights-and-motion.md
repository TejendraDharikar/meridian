# ADR 0031: More tab, Insights, metric library and motion

- Status: Accepted
- Date: 2026-12-26

## Context

Gym (ADR 0030) and a summary across the whole app make seven screens. ADR 0016 fitted five tabs at
360px and said a sixth would need a rethink. The owner also asked for more of life to be tracked,
shown in bar charts and with lively animation.

## Decision

### Navigation

- **Phones show Today, Gym, Money, Insights and More.** More is a page that lists Plans, Projects
  and Metrics, and its tab stays marked on those screens. From `sm` up there is no More: every
  screen has its own pill. This replaces the five-tab list in ADR 0016.

### Insights

- `GET /v1/insights?period=WEEK|MONTH|YEAR&date=` sums activities, workouts, money (in the user's
  currency only) and every metric, with one bar per day, or per month for a year.
- **A running period is compared with the same number of days before it.** Three days of this week
  are set against the first three days of last week, never the whole of it. A finished period is
  compared with the whole one before.
- **Changes are worded without judgement** ("+20% vs the same days last week"). Whether more is
  better depends on the number and the person.
- Metrics show their average over the days that were logged, so a missed day is not a zero.
- Cards with nothing in either period are left out. Days still to come have no value.
- The web app refreshes Insights whenever it is opened, so no other screen has to know about it.

### Metric library

- A list in the web app (`metric-presets.ts`) offers common metrics with a unit and, where one
  suits most people, a suggested goal. Adding one makes an ordinary metric; nothing new is stored.
  Numbers that depend on the person, such as weight and calories, come without a goal.

### Charts and motion

- **One hand-written `BarChart`** draws every new chart: one series from zero, a tooltip, and a
  table with every value for keyboard and screen reader users. No chart library was added.
- Bars grow in one after another and slide to their new height when the range changes. Insights
  slide in from the side being moved towards. Totals count up.
- **Celebrations are kept for real events**: a new record, or a metric reaching its goal.
- All of it is off with `prefers-reduced-motion`.

## Consequences

- Plans, Projects and Metrics take one more tap on phones.
- The Android app got Gym and Insights later, in [ADR 0032](0032-mobile-gym-and-insights.md).
- Money in other currencies is not part of Insights.
