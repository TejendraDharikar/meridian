# ADR 0008: Plan status and the timeline

- Status: Accepted
- Date: 2026-11-28

## Context

Phase 5 added plans (goals with a start and end date) and a timeline view with a today marker.
A plan's state depends on the calendar, so it changes every day without anyone editing it.

## Decision

- **Status is derived, never stored.** `DONE` when `completedAt` is set; otherwise `UPCOMING` when
  it starts after today, `OVERDUE` when it ended before today, else `IN_PROGRESS` (start and end
  days both count). "Today" is the user's own time zone. The service computes it for responses
  (`services/plan-status.ts`); the repository's `status` filter encodes the same rules in SQL so
  paging stays correct. The two are covered by the same integration cases.
- **Completion keeps its first time.** `isCompleted: true` stamps `completedAt` once; repeating it
  does not move the stamp. `false` clears it.
- **Dates.** The end may not be before the start; on edit the check uses the stored value for any
  date not sent. The web form checks the same rule before sending.
- **The web app filters in the browser.** It loads plans by start date (100 per page, "Load more"
  beyond that) and applies the status pills locally, so switching is instant and every pill shows
  its count. The API filter remains for other clients.
- **Timeline window fits what is shown.** From the earliest start to the latest end, always
  including today, padded three days each side and at least 28 days wide (extra width split
  evenly). Month starts get gridlines; today gets a marker on the axis and in every row.
- **Built from plain HTML and CSS.** Bars are absolutely positioned by percentage. They grow from
  their start date and rows rise in, staggered by row; the overview counts up and its progress bar
  fills. All motion is `motion-safe:` and the browser test captures the timeline with reduced
  motion. Bars are decorative (`aria-hidden`); each row's text says the dates, status and timing.

## Consequences

- A plan's status can change overnight with no write, so clients must not cache it across days.
- If someone keeps more than 100 plans, pill counts cover only the pages loaded so far.
