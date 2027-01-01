# ADR 0044: Settings, quick add and the weekly review in the app

- Status: Accepted; [ADR 0045](0045-mobile-data-files-and-moving-entries.md) replaced keeping downloads
  on the website and leaving a saved transaction's date alone
- Date: 2026-12-30
- Builds on: [ADR 0026](0026-mobile-app-sign-in.md), [ADR 0028](0028-mobile-offline-changes.md),
  [ADR 0036](0036-quick-add-without-ai.md), [ADR 0037](0037-weekly-review-without-ai.md)

## Context

The app could not change the account or the categories, bring over yesterday's unfinished activities,
read a typed line for money or show the weekly review. The website does all of it, and the API needs
no change.

## Decision

- **Settings opens from More.** It holds the account, the currency, the categories and deleting the
  account. Downloading data stays on the website, where a file is easier to keep.
- **A password change replaces this phone's session.** The server ends every session and answers with
  a new one. It goes to secure storage only. The query cache is saved on the phone as plain text, so
  the session never goes there.
- **These changes need a connection:** the server checks the password, the code or the name, or
  decides which activities are unfinished. Offline they fail at once and keep what was typed.
- **The app has its own list of currencies.** The phone's JavaScript cannot list or name them. A test
  checks that the API accepts every one.
- **Quick add and the review use copies of the website's rules** and of its tests, as ADR 0028 allows
  until a third copy.
- **A new transaction has a date,** which starts on today, because a line can name another day. The
  form for changing a transaction still leaves the date alone.
- **A closed review is kept on the phone,** and logging out forgets it. "See the charts" opens
  Insights on last week, with More under it to go back to.

## Consequences

- A currency introduced later has to be added to the app's list by hand.
- A transaction added for another month is not in the list on the screen, which shows this month.
- If the answer to a password change is lost, the phone has to log in again with the new password.
