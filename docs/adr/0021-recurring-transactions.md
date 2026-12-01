# ADR 0021: Recurring transactions

- Status: Accepted
- Date: 2026-11-29

## Context

Rent, salary and bills were typed in again every month. The owner asked for transactions that
repeat. The API runs on Render's free plan, which sleeps after about 15 idle minutes (ADR 0012), so
a timer inside the API would miss its runs.

## Decision

### Rules

- A `RecurringTransaction` holds the type, amount, currency, optional category and note, a
  `frequency` (`WEEKLY`, `MONTHLY`, `YEARLY`), a `startDate`, an optional `endDate` and the
  `nextDate` not yet recorded.
- **Dates count from the start date.** A monthly rule keeps its day and falls on the last day of a
  shorter month (31 Jan → 28 Feb → 31 Mar). A yearly 29 February falls on the 28th in other years.
  The pure functions in `services/recurrence.ts` are unit tested for both.
- **Status** is worked out, not stored: `ENDED` once `nextDate` passes `endDate`, otherwise
  `PAUSED` or `ACTIVE`. An ended rule reports no next date.
- **Editing changes future repeats only.** The schedule (frequency and start) cannot change,
  because that would move repeats already recorded; the form says to delete the rule and add a new
  one instead.
- **Pausing records nothing. Resuming skips the repeats missed while paused** (the owner's choice):
  a pause usually means the payment did not happen.
- **Deleting a rule keeps its transactions.** Their link becomes null (`ON DELETE SET NULL`), so they
  read as ordinary transactions. Deleting the rule's category makes its future repeats
  uncategorised, like transactions.

### Recording repeats without a timer

- `POST /v1/recurring-transactions/apply-due` records every repeat due up to **today in the user's
  time zone**. The web app calls it when Money opens, after any rule change (a new rule may start
  in the past) and before a transactions export.
- **No duplicates, even at once from two tabs.** Transactions recorded by a rule carry
  `recurringTransactionId`, and a unique index on `(recurringTransactionId, date)` lets each date
  in once (`createMany … skipDuplicates`). The rule's `nextDate` only moves forward (a conditional
  update), so a slower apply cannot move it back. An integration test runs six applies in
  parallel.
- A deleted (soft-deleted) repeat keeps its place in the index, so the next apply does not bring
  it back.
- One apply records at most 400 repeats per rule (`MAX_REPEATS_PER_APPLY`), so a weekly rule
  started years back does not flood the list. The rest follow on the next apply.
- A start date in the past fills in the repeats since then. This is how you enter "rent since
  September".

### Web

A **Repeating** section in Money's month view: each rule shows its amount, category, schedule
("Monthly on the 1st") and "Next: Tue 1 Dec", or Paused / Ended, with Edit, Pause or Resume, and
Delete. Rows are sorted by next date. A separate "coming up this week" line was built and removed,
because it only repeated those rows. Transactions recorded by a rule show a "Repeats monthly" tag.

## Consequences

- Repeats appear when someone opens Money (or exports), not at midnight. Totals read through the
  API alone, such as a future integration, would miss repeats not yet applied.
- A "Repeat" option inside the New transaction form is left out for now. Adding it later reuses
  the same endpoint.
