# ADR 0018: Monthly budgets per expense category

- Status: Accepted
- Date: 2026-11-29

## Context

Users could see where their money went each month but not whether that was more than they meant
to spend. A budget is a limit to compare spending against, with a warning before it is passed.

## Decision

### Model

- **One budget per expense category, the same limit every month.** `Budget` holds `categoryId`
  (unique), `amountMinor` and `currency`. Nothing is stored per month: spending comes from the
  month's transactions, so editing or deleting a transaction updates its budget at once and there is
  no running total to drift.
- **One overall monthly budget is left out** until someone asks for it (YAGNI).
- **Currency.** A new budget takes the account currency. Only expenses in the budget's currency count
  against it; nothing is converted (ADR 0007). After the account currency changes, an old budget
  keeps its currency. To move it to the new one, delete it and add it again.
- **Deleting the category deletes its budget** (`ON DELETE CASCADE`), and deleting the account
  removes both. A budget is a setting, not a record, so it is hard-deleted, unlike transactions.
- `amountMinor` is a positive `BIGINT` with a CHECK constraint, and goes through `toSafeAmount` like
  every other money field.

### API

| Endpoint                        | Does                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `GET /v1/budgets?month=YYYY-MM` | Every budget, sorted by category name, with that month's spending                                             |
| `POST /v1/budgets`              | Adds a budget. 400 for a category that is not one of the user's expense categories, 409 if it already has one |
| `PATCH /v1/budgets/{budgetId}`  | Changes the limit only                                                                                        |
| `DELETE /v1/budgets/{budgetId}` | Deletes it                                                                                                    |

Each listed budget has `spentMinor`, `remainingMinor` (negative when over) and a `status`:

| Status     | When                             |
| ---------- | -------------------------------- |
| `ON_TRACK` | Spent less than 80% of the limit |
| `NEAR`     | From 80% up to the limit itself  |
| `OVER`     | Spent more than the limit        |

The 80% line is `NEAR_LIMIT_PERCENT` in `services/budget-status.ts`. The status is computed on the
server with bigint arithmetic, so the web app does not repeat the rule. The list makes one spending
query per currency used by the user's budgets, which is almost always one, and reuses
`TransactionRepository.expensesByCategory`.

The list is not paginated: a user has at most one budget per expense category.

### Web

A Budgets section on the Money screen, between the hero and Spending by category, follows the
month being viewed. Each row shows the category, the status in words, a bar filled to the share
spent (accent, highlight or danger colour; capped at full), "spent of limit" and "left" or "over".
"New budget" opens the add form in place. It offers only categories without a budget and can create
a new category. Edit changes the limit in place, and Delete asks first. Any transaction change also
refetches the budgets.

## Consequences

- Past months are measured against today's limit, because limits are not kept per month. If someone
  needs a limit's history, add an effective-from month.
- Budgets are not in the CSV export, which covers records, not settings.
- [PRICING_PLAN.md](../PRICING_PLAN.md) lists budgets as a paid feature. There are no paid plans
  yet, so every account has them.
