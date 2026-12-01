# ADR 0007: Money amounts, currencies and transaction categories

- Status: Accepted
- Date: 2026-11-28

## Context

Phase 4 added transactions, monthly totals, spending by category and the currency setting. Money
must never be rounded, and an account can hold transactions in more than one currency once its
currency setting changes.

## Decision

- **Integers end to end.** `amountMinor` is `UNSIGNED BIGINT` in MySQL and a JSON integer in the
  API. The repository converts with `toSafeAmount`, which throws rather than round anything beyond
  `Number.MAX_SAFE_INTEGER`; totals and the net are summed as `bigint` before converting.
- **No floats in the browser either.** `lib/money.ts` turns typed text ("1,250.50") into minor
  units and minor units back into text with string arithmetic. Decimal places come from `Intl` for
  the currency (2 for NPR, 0 for JPY, 3 for KWD). Display passes a numeric string to
  `Intl.NumberFormat`, which formats it without converting to a float.
- **Currency.** A new transaction uses the account currency (the form has no per-transaction
  picker). Changing the setting in `/settings` does not convert anything: old transactions keep
  their currency, the monthly summary returns one total per currency, and the Money screen shows
  the account currency first with the others listed below. Spending by category covers one currency
  (the account's by default).
- **Category kind follows the type.** An expense needs an `EXPENSE` category and an income an
  `INCOME` one, with the ownership rule from ADR 0006 (`services/category-rules.ts`, shared with
  activities). An edit that changes the type but keeps a category of the old kind is refused with a
  400 on `/body/categoryId` instead of silently dropping the category.
- **Soft delete.** Deleting sets `deletedAt`; every list, total and lookup ignores those rows, and a
  second delete or an edit of a deleted transaction is a 404.
- **Transactions page with "Load more".** Lists are newest first by `(date, createdAt, id)`. The web
  app builds the infinite query on TanStack directly: openapi-react-query's helper sends `cursor=0`
  for the first page, which the API rejects as a cursor it never issued.

## Consequences

- Any new money field follows the same path: bigint column, `toSafeAmount`, `lib/money.ts` on the web.
- Converting between currencies is out of scope; totals are never added across currencies.
