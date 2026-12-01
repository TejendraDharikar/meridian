# ADR 0020: Money trends

- Status: Accepted
- Date: 2026-11-29

## Context

Money showed one month at a time. Questions like "am I saving?", "which month went badly?" and
"where does most of my money go?" needed several months side by side. The owner asked for the
section to work like a money management dashboard, not just a chart.

## Decision

### API

`GET /v1/money/trend?month=YYYY-MM&months=3|6|12` (6 by default, currency optional) returns, for
the months ending with `month`:

- `months`: income, spent and net per month, oldest first, with **zeros for empty months** so the
  chart has no holes;
- `totals`, and `averageIncomeMinor` / `averageExpenseMinor` over every month of the period,
  rounded half up **in bigint** (the only rounding of money anywhere, and only for an average);
- `topCategories`: the five largest spending categories over the period.

It uses one currency, the user's by default, and never converts (ADR 0007). Monthly totals come
from Prisma `groupBy` on `(date, type)`, at most 366 rows for a year, added into months in the
service. This keeps the query typed instead of raw SQL with `date_trunc`. Top categories reuse
`expensesByCategory` over the whole range.

### Web

A **Trends** section on Money, below Spending by category. It ends at the month being viewed.

- **Period:** 3, 6 or 12 months, using the shared segmented choice. The choice is kept per visit,
  not in the URL.
- **Summary tiles:** average income, average spent, savings rate (net ÷ income over the period, a
  whole percent; "—" without income) and best month (highest net, skipping empty months).
- **Chart:** income and spent bars side by side for each month, with the net as a line, on **one
  axis** that always includes zero and drops below it when a month's net is negative.
  - Hand-written SVG (no chart library, as in ADR 0010), drawn at the measured pixel width
    (`useElementWidth`), so lines stay 2px and bars at most 24px on any screen.
  - Each month is a button. Hovering or focusing it shows a tooltip with all three values, and
    pressing it opens that month. Its accessible name reads the month's figures.
  - Gridlines come from 1/2/5 × 10ⁿ steps. Axis labels are compact ("NPR 40K"). On narrow
    screens, every other month is labelled, counting back from the month being viewed.
  - Series colours `--color-chart-income` / `--color-chart-spent` have their own light and dark
    values. Both pairs passed the colour-blind separation, lightness, chroma and 3:1 contrast
    checks of the dataviz validator. The app's accent teal failed the chroma check, so it is not
    reused here.
  - A legend names all three series, and "Show as a table" lists every month and the total, so
    no number lives only in the picture.
- **Change from the month before**, in words. A month still in progress is reported "so far" next
  to last month's total and never called "less", because part of a month always looks lower than
  a whole one.
- **Where the money went:** the top categories with their share of the period's spending, as a
  percentage, so the browser divides no money.

The demo seed now has twelve months of transactions with some variety, so every period has data.

## Consequences

- [PRICING_PLAN.md](../PRICING_PLAN.md) lists charts beyond the last 3 months as paid. There are
  no paid plans yet, so every account gets 3, 6 and 12 months. Limiting free accounts later means
  hiding the 6- and 12-month choices, with no API change.
- The trend is refetched with the other money queries after any transaction change.
- Periods longer than 12 months, or picking a custom range, would need a new length in the
  contract.
