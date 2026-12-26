# ADR 0042: Rings for shares, bars for amounts

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0010](0010-metric-entries-and-the-trend-chart.md),
  [ADR 0020](0020-money-trends.md)

## Context

The owner asked for pie and bar charts where they suit. Charts so far were lines and bars, drawn by
hand without a chart library.

## Decision

- **A ring shows parts of one whole:** the month's spending by category, sets per muscle group, and
  projects by status. The total is in the middle, and a list beside it names every amount and share,
  so nothing depends on telling colours apart.
- **Small slices become "Other"**, which says what it holds: beyond six slices, or when two or more
  are under 3%. Muscle groups and projects have few enough parts to show them all.
- **Bars compare amounts over time:** sets per week, and each week's income next to its spending.
  Weight and measurements stay lines, because what matters there is the direction.
- **Weeks in Money run Monday to Sunday and stop at the month's edges**, so they add up to the
  month. They are worked out on the device from the daily totals of `GET /v1/insights`, which
  needed no new endpoint.
- **Still no chart library.** The website draws rings in SVG. The Android app uses
  `react-native-svg`, at the version Expo lists for its release, because plain views cannot draw arcs.

## Consequences

- An Android build made before this lacks the native SVG code, so it needs a new build. Expo Go
  already has it.
- Categories keep the colours their owner chose, so two can look alike. The gaps between slices and
  the list still separate them.
