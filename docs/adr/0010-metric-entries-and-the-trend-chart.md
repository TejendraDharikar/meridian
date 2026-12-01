# ADR 0010: Metric entries and the trend chart

- Status: Accepted
- Date: 2026-11-28

## Context

Phase 7 added metrics: user-defined numbers (sleep, weight, water, mood) with one value per day
and a trend line. The contract and tables came from Phase 1; this phase decided how values are
saved, which days are allowed, and how the trend is drawn without a chart library.

## Decision

- **One value per day, saved by `PUT …/entries/{date}`.** Saving creates the day's entry or
  replaces its value; there is no separate create and update. The `(metricId, date)` unique index
  enforces it. If two saves for the same new day race, the loser's insert fails on that index and
  is retried once as an update, so the client never sees a 409 or 500 for it.
- **No values for future days (owner's call).** A day after today in the user's time zone is
  rejected with 400 at `/path/date`. The web form refuses it first, and the date picker's `max` is
  today. A `from` after `to` on the entries list is also a 400.
- **Names are unique per user, ignoring case.** The `utf8mb4_unicode_ci` collation makes the
  existing `(userId, name)` index case-insensitive, so "Sleep" and "sleep" collide (409) without
  extra code. Deleting a metric deletes its entries through the foreign key's `ON DELETE CASCADE`.
- **One request per metric feeds the whole screen.** The web app fetches the last 90 days (the
  longest chart range) for each metric. That always fits in one page of 100, so there is no cursor
  loop. The card, the 7/30/90-day chart and the history list all read from that one cache entry,
  so switching ranges is instant.
- **Optimistic saves.** Logging a value writes it into that cache at once (a new day gets a
  `pending-` id) and rolls back on failure with a message. Value fields are cleared on submit, not
  after the save, so a value typed meanwhile for the next day is not wiped.
- **A hand-written SVG chart, no library.** No chart library is on the approved stack, and the
  maths is small: days map to x across the range, and values map to y between the range's lowest
  and highest values (a flat series sits in the middle). The pure `buildTrendChart`
  (`features/metrics/trend-chart.ts`) is unit tested.
  - **A missing day breaks the line** instead of bridging it, so gaps in logging are visible.
    Dots mark every point up to 31 points, and only lone days beyond that.
  - The line draws in with `pathLength=1` and a dash offset, re-keyed on each metric or range
    switch. `motion-reduce` turns the transition off.
  - Screen readers get a one-line summary as the SVG's label (days logged, lowest and highest
    value, latest value), and the history list below it holds every value as text.
- **A shared `useHasDrawn` hook** (`lib/use-has-drawn.ts`) replaced four copies of the
  "draw after the first frame" effect.

## Consequences

- A metric logged more often than daily (several readings a day) does not fit; that would need a
  timestamped reading table, which is not needed now.
- More than 90 days of history is not shown on the web yet, although the API pages through all of
  it.
- Each metric costs one entries request on load. That is fine for the tens of metrics a person
  keeps; a combined endpoint can come later if needed.
