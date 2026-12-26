# ADR 0039: Sets can have a time, and templates a plan

- Status: Accepted
- Date: 2026-12-26
- Changes: [ADR 0030](0030-gym-workouts-and-records.md)

## Context

The owner wants sets, reps and time for every exercise. Only cardio sets had a time, and a template
only said how many sets to do.

## Decision

- **Any set may have a duration.** It stays required for cardio and is optional for weights and
  bodyweight. The column was already there, so only the service's rule changed.
- **A stopwatch on each set fills it in,** or it is typed as "45" or "1:30". One set is timed at a
  time; ticking a set stops its stopwatch, and starting one ends the rest.
- **A time is never suggested from last time,** unlike reps and weight: it is measured, so filling it
  in would record something that did not happen.
- **Templates may plan reps and time per set** (`targetReps`, `targetSeconds`), both optional. Planned
  reps come before last time's as the suggestion. Cardio is planned by time alone.
- **A longer set of weights is not a record** to celebrate, because slower is not better.

## Consequences

- Workouts in progress saved before this open with blank times, so an update loses nothing.
- The Android app keeps and shows times and uses planned reps, but has no stopwatch or fields for
  them yet. Editing a template there keeps its plan.
