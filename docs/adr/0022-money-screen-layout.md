# ADR 0022: Money screen layout, with nothing shown twice

- Status: Accepted
- Date: 2026-11-29

## Context

After budgets, trends and alerts were added, the Money page showed the same figures in several
places. A review of a full page found:

- this month's spending three times (totals card, the Trends sentence and the chart);
- this month's net twice (totals card and the Trends "Best month" tile);
- spending per category in three lists (Budgets, Spending by category, Trends' top categories);
- single-transaction days repeating the amount in the day heading;
- the month name in both the totals card and "Period ending …".

The cause was one long page mixing _this month_ with _several months_, and two lists of the same
categories. The owner asked for the arrangement that is most logical and easiest to use.

## Decision

- **Two views, Month and Trends**, as links (`/money` and `/money?view=trends`, plus `month=` when
  it is not the current month), so back, refresh and sharing keep the view. Both share the month
  arrows.
  - **Month:** totals card (with the budget alert), New transaction, Spending by category, Repeating
    and Transactions.
  - **Trends:** the arrows without the totals (the tiles and chart cover them), then the trend.
    Pressing a month in the chart opens it in the Month view.
- **Budgets live in Spending by category.** Each category appears once, largest spending first:
  - a category with a budget shows its status, "spent of limit" and what is left or over;
  - one without a budget shows a bar against the largest and **Set budget**, which opens the form
    in place with the category already chosen;
  - "Set a budget" under the list covers categories with no spending yet.

  A budget in another currency than the list stays a separate row, because currencies are never
  added together (`category-rows.ts`).

- **A day heading shows its net only when the day has more than one transaction.**
- The Trends period label is for screen readers only, since the month is named just above it.
- Kept on purpose:
  - the budget alert in the totals card, which links down to the list and matters when the list is
    below the fold;
  - the Trends sentence for the current month, which is no longer a repeat now that the Trends view
    hides the totals card.

### Organising the Month view

A second pass grouped the Month view more consistently:

- **One toolbar** under the totals card: the Month / Trends tabs, and New transaction on the
  right. On phones the button wraps under the tabs at full width.
- **Every section header has the same shape:** the title on the left and that section's add action
  on the right ("Set a budget", "Add" for repeating). The forms open under the header, so no list
  ends in a button any more.
- **Repeating is folded into one line** ("2 repeating · Next: Tue 1 Dec for Salary") with
  Show/Hide (`aria-expanded`), because rules are set up once and rarely touched. While open, the
  line drops the next date, since the rows show it.
- **Transactions are one card** with day subheadings, not a card per day.

## Consequences

- One section and one list fewer in the Month view. Trends is one tap away instead of a long
  scroll.
- Links and tests that looked for a "Budgets" region now look in "Spending by category".
- An accessibility scan of the merged list found the Set budget button's name did not contain its
  visible text (WCAG 2.5.3). It now reads "Set budget for Rent".
