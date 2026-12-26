# ADR 0029: Metric goals and streaks

- Status: Accepted
- Date: 2026-12-19

## Context

Metrics had a name and a free-text unit. With no place for a target, the owner typed targets into
the unit ("4-5 liters", "8 hrs"), so values read "3 4-5 liters" and "6.3 8 hrs", and the quick-log
placeholder looked like a value already logged. Logging had also stopped for days without the
screen saying so, and Today's progress ring counted activities only.

## Decision

- **Two nullable numbers, `goalMin` and `goalMax`, on `Metric`.** Which ones are set gives the
  kind of goal: `goalMin` alone is "at least", `goalMax` alone "at most", both a range (equal
  values mean an exact target). No enum is stored, because it would only repeat what the nulls
  already say. Bounds are inclusive.
- **`goalMin <= goalMax` is checked three times:** the web form (error on the upper field), the
  service (400 at `/body/goalMax`, merging a one-sided PATCH with the saved other side) and a
  CHECK constraint. The CHECK is the backstop; the first two give a message the user can act on.
- **No data migration for existing units.** Text like "8 hrs" cannot be split safely into a unit
  and a goal, and the owner has four metrics, so they are fixed by hand once.
- **Streaks are worked out in the browser, not stored.** `currentStreak`
  (`features/metrics/goals.ts`) counts days in a row with a value inside the goal, ending today, or
  yesterday while today is not logged yet. Without a goal any logged value counts. It reads the
  90 days each metric already loads (ADR 0010), so a streak that fills them shows as "90+".
- **The card shows "Goal 4–5 L · 2-day streak".** The goal shows while values load; the streak
  needs them. The unit appears once at the end of a range.
- **Today's ring adds metrics logged that day.** With no metrics it reads as before ("1 of 2
  activities done"); with metrics its accessible name splits the count ("2 of 5 done: 0 of 1
  activities, 2 of 4 metrics logged"). It uses the same cached entries as the cards, and counts no
  metrics while they load or if they fail, so activities still show.

## Consequences

- A streak longer than 90 days is not counted exactly; a server-side count can come later if it
  matters.
- A goal that changes over time (say, more water in summer) is applied to past days too, because
  only the current goal is stored.
- The trend chart does not draw the goal band yet; that is a small follow-up on `buildTrendChart`.

## Note on the number

This ADR was written as 0026 on a branch, while 0026 was also taken by mobile sign-in. It became
0029 when the branches were merged. The applied migration `20261219000000_metric_goals` still says
0026 in its comment, because applied migrations are never edited.
