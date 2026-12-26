# ADR 0041: Exercises carry a usual plan

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0039](0039-set-times-and-planned-sets.md)

## Context

The owner wants to set sets and reps in the gym's Exercises section. Only templates had a plan, so
the same numbers were typed again in every template, and an exercise added to a workout by hand
always started with three blank sets.

## Decision

- **An exercise may have usual sets, reps and time** (`targetSets`, `targetReps`, `targetSeconds`),
  all optional. Cardio has no reps, as in templates.
- **Adding the exercise uses them:** a workout starts with that many sets and suggests the reps and
  time, and a template starts filled in.
- **The closest plan wins.** A template that plans reps or time keeps its own. One that only says how
  many sets takes the exercise's usual reps and time, so templates made before this gain from it too.
- **Without a usual plan nothing changes:** three sets, and last time's numbers as the suggestion.

## Consequences

- Changing an exercise's usual plan changes templates that left reps and time blank, but never a
  workout that has started or was saved.
