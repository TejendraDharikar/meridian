# ADR 0043: Money in views on the phone, and what repeats there

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0021](0021-recurring-transactions.md), [ADR 0023](0023-today-as-the-daily-home.md),
  [ADR 0033](0033-mobile-plans-projects-and-more-tab.md)

## Context

The website's Money page holds budgets, repeating payments and trends as well as the transactions,
and Today holds routines. The Android app had none of these. On a phone, putting them all on one
page would push the transactions, which are used daily, several screens down.

## Decision

- **Money on Android shows one view at a time**, chosen under the month's totals: Transactions
  (first), Budgets, Repeating and Trends. Gym already works this way. The month and its totals stay
  on top, and the arrows change the month for every view that depends on it.
- **A budget that is near or over its limit is named under the totals**, whichever view is open.
  The transaction form warns while typing when an expense would pass its budget; it can be saved.
- **Routines sit under the day's activities**, folded into one line, as on the website.
- **Budgets, repeating payments and routines can be read offline, but changing them needs a
  connection**, like plans and projects (ADR 0033). They are set up once and rarely changed.
- **The app asks the server to record what is due** (ADR 0021, ADR 0023) when Money or a day opens,
  when the date changes, when the connection returns, on pull-to-refresh and after a rule changes.
  It asks nothing while offline. A failure is quiet, because the next of these tries again. Asking twice is safe: the server records each repeat once.

## Consequences

- Repeats due while the phone is offline appear once it is back online.
- The rules for budget warnings, schedules, trend summaries and weekday names are copied from the
  website, as ADR 0028 allows until there is a third copy.
