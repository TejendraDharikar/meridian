# ADR 0045: Data files and moving entries in the app

- Status: Accepted
- Date: 2027-01-01
- Builds on: [ADR 0011](0011-theme-accessibility-errors-and-csv-export.md),
  [ADR 0028](0028-mobile-offline-changes.md), and replaces two choices of
  [ADR 0044](0044-mobile-settings-quick-add-and-review.md): that downloading stays on the website, and
  that a saved entry keeps its date

## Context

An activity or transaction saved on the wrong day had to be deleted and added again. Keeping a copy of
your data needed the website. The API already does both.

## Decision

- **The edit forms have a date.** It is sent only when it changed, so a day changed on another device
  meanwhile stays. Offline, the moved entry shows on its new day or month at once if the phone has
  that day or month; it is found among everything loaded, as on the website.
- **Settings saves or shares one CSV at a time,** the same files as the website's. Saving asks for a
  folder and starts in Documents, because Android does not allow the phone's top folder. Closing the
  picker is not an error.
- **Two libraries:** `expo-file-system`, which Expo already brought in, and `expo-sharing`. Both work
  in Expo Go.
- **The app puts the byte order mark back.** Reading an answer as text drops it, and without it
  spreadsheets garble Nepali text.
- **A shared file stays in the app's cache until the next share or logging out.** The other app may
  still be reading it when the share menu closes.

## Consequences

- Saving and sharing need a connection, because the server makes the files.
- A saved file belongs to the user: logging out does not delete it.
- Totals of both months change only once the server has the moved transaction.
