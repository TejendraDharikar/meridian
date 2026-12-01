# ADR 0023: Today as the daily home

- Status: Accepted
- Date: 2026-11-29

## Context

The spec describes activities as "what they did each day, with category and minutes, and a
done/not done tick", with a hero showing done out of total and time logged against time planned.
Today is therefore a daily planner you tick off. It is also the first screen of a whole-life
tracker, so the owner agreed this aim:

> **Today is your daily home: plan the day, get it done, and see anything else that needs you
> today.**

The screen missed three parts of that: routines were typed again every day, yesterday's unfinished
items dropped out of sight, and things due elsewhere (metrics, plans, money) needed a visit to each
tab.

## Decision

### Plan the day faster

- **Quick add:** a title field at the top of the list adds an activity on Enter and keeps focus for
  the next. Minutes and category are optional and added later with Edit. "New activity" moved into
  the Activities header and still opens the full form. Rows hide minutes when there are none.
- **Routines:** activities that come back on chosen ISO weekdays (`Routine.weekdays`, 1 = Monday to
  7 = Sunday). "Every day", "Weekdays" and "Weekends" are just labels for those day lists.
  - `POST /v1/routines/apply { date }` adds each active routine due that weekday. **Only today or a
    later day** is accepted: missed days are not filled in, since a day is planned on or before the
    day, and back-filling would only create leftovers.
  - A `RoutineOccurrence (routineId, date)` row is written with the activity. It outlives the
    activity, so deleting a routine's activity is not undone by the next apply (activities are
    hard-deleted, so a unique index on Activity alone would not do), and parallel applies add
    it once. Inserting with `skipDuplicates` avoids aborting the transaction on a clash.
  - The web app applies routines when Today shows a day that is today or later, and after any
    routine change. Routine activities carry `routineId` and a "Routine" tag. Editing a routine
    changes later days only, and deleting it keeps what it added.
  - The Routines section is folded into one line ("2 routines · 1 paused"), like Repeating on
    Money, because routines are set up once.
  - "Every N days" is left out until someone asks for it.

### Keep unfinished work in sight

- `POST /v1/activities/move-unfinished { fromDate, toDate }` moves a day's not-done activities in
  one update.
- On today, a notice names yesterday's unfinished activities with **Move to today**. Each unfinished
  row also has **Move to today** (on a past day) or **Move to tomorrow**. Done activities stay where
  they happened.
- Only yesterday is offered in bulk. Older leftovers stay on their day and can be moved one at a
  time from there.

### See what else needs you

A **Needs you today** card, on today only and only when something applies:

- metrics without a value today, logged in place with the Metrics screen's quick-log form;
- plans overdue or ending within two days (`PLAN_ENDING_SOON_DAYS`);
- money repeats due today or earlier (they are recorded when Money opens, ADR 0021);
- budgets over their limit this month.

It reads the existing endpoints, so there is no new API. It stays hidden while loading, and a source
that fails to load shows nothing here (its own screen shows the error). The rules are pure
functions in `features/today/attention.ts`.

## Consequences

- Today makes a few more requests when it opens (metrics and their recent entries, plans, repeats,
  budgets, routines). A combined "today" endpoint can replace them if that ever becomes slow.
- A 7-day completion strip in the hero was considered and left for later. It needs a range summary
  endpoint, and the features above mattered more.
