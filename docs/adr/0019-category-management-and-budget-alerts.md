# ADR 0019: Managing categories and budget alerts

- Status: Accepted
- Date: 2026-11-29

## Context

The API could rename, recolour and delete categories, but the web app could only add them. Budgets
([ADR 0018](0018-monthly-budgets-per-category.md)) showed their status only in their own section,
so a budget going over was easy to miss, and nothing warned before an expense passed one. Both
are web-only changes; the contract is unchanged.

## Decision

### Categories in Settings

- A **Categories** card in Settings, with an Expense / Income / Activity choice. It lives in Settings
  rather than on Money because activity categories belong to Today.
- Rows edit in place (name and colour) and delete after a confirmation that says what happens:
  items become Uncategorised, and for an expense category, "its budget, if it has one, is deleted".
  The confirmation does not look the budget up, to avoid a request for one sentence.
- **Colours come from a fixed set of ten** (`features/categories/category-colors.ts`), the starter
  categories' colours plus two. The owner chose a fixed set over a free picker: every dot stays
  distinct in both themes and it is quicker on a phone. A colour from outside the set (set through
  the API earlier) is offered as "Current colour", so renaming never changes it silently.
- **Saving or deleting a category refetches every query.** A rename changes names on Money, and a
  delete uncategorises transactions and activities and removes a budget. Listing each affected
  screen would miss the next one added.
- The pill-shaped choice used for the theme, the transaction type and now the category kind is one
  component (`components/ui/segmented-choice.tsx`), since this was its third copy.

### Budget alerts

| Where            | Shows                                                                | When                                             |
| ---------------- | -------------------------------------------------------------------- | ------------------------------------------------ |
| Month totals     | "Rent is over budget · Fun is near its limit", linking to `#budgets` | Any budget is `OVER` or `NEAR`; over first       |
| Transaction form | "This puts Food NPR 300.00 over its NPR 1,000.00 budget."            | The expense would take the budget past its limit |

- The form only warns about going **over**, not near, so ordinary entries are not nagged. It is a
  warning, not a block: the transaction still saves.
- The check (`features/money/budget-warning.ts`) uses the budgets for the month of the date in the
  form, and only the budget of the chosen category in the same currency. When editing, the
  transaction's saved amount is taken out first if it already counts towards that budget (same
  category, currency and month, and an expense), so it is not counted twice.
- The warning sits in a polite live region, so each digit typed does not interrupt a screen reader.
- The month totals and the Budgets section share one query. When the totals mount they retry a
  failed budgets request, so a single failure often clears without the user pressing Try again.

## Consequences

- The form warning is worked out in the browser from the last fetched budgets. If another device
  added spending in the meantime, it can be slightly out of date. The Budgets section is correct
  after the save, because saving refetches it.
- Adding a colour to the set is one line; removing one keeps it working as "Current colour" for the
  categories that use it.
