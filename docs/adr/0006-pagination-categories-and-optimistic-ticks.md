# ADR 0006: Cursor pagination, category rules and optimistic ticks

- Status: Accepted
- Date: 2026-11-28

## Context

Phase 3 built the first feature endpoints (categories and activities) and the Today screen. A few
choices made here will be reused by every later feature, so they are written down once.

## Decision

- **Cursors are opaque.** A cursor is the base64url JSON of the sort keys of the last item on a
  page (`lib/cursor.ts`). Repositories fetch `limit + 1` rows; the extra row only proves a next page
  exists. Every list sorts on a unique key pair: activities by `(createdAt, id)`, categories by
  `(name, id)`. A cursor we did not issue returns 400 with the field path `/query/cursor`.
- **Calendar days are checked in the service.** The contract's `format: date` accepts impossible
  days such as `2026-02-30`, which MySQL then rejects with a server error. Services call
  `requireCalendarDate` so these return a 400 with a field path.
- **A category belongs to the caller and has the right kind.** An activity's `categoryId` must be
  one of the caller's `ACTIVITY` categories. Another user's category, a missing one and an `EXPENSE`
  one all get the same 400 on `/body/categoryId`, so IDs reveal nothing. Money will apply the same
  rule for `EXPENSE` and `INCOME`.
- **Starter categories.** Finishing sign-up gives the account a default set of activity, expense and
  income categories (`services/default-categories.ts`). `createMany` skips duplicates, so this is
  safe to repeat. Users add their own inline from the activity form.
- **The day is in the URL.** Today reads `?date=YYYY-MM-DD`; a missing or invalid value means today
  in the user's `timeZone` from `/me`, never the browser's. Today itself keeps the plain `/today`.
- **Optimistic ticks.** Ticking writes the list and the summary into the query cache before
  cancelling in-flight refetches (`revert: false`, so a cancelled refetch cannot restore the old
  value), rolls both back on error and refetches on settle. Because the cache only re-renders a tick
  later, the checkbox holds the user's choice with React's `useOptimistic` until the save settles;
  without it the box visibly snapped back for a frame (the e2e tests caught this on the phone
  viewport).
- **One page for small lists.** The web app asks for the contract's maximum (100) for a day's
  activities and for categories and does not page further. Long lists (transactions) will page.

## Consequences

- New list endpoints reuse `encodeCursor`/`toPage` and `readPageRequest`; only the sort keys differ.
- Every endpoint that takes a calendar day must call `requireCalendarDate`.
- If a day ever holds more than 100 activities, the Today screen shows only the first 100.
