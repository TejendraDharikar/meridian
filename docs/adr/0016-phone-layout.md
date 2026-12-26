# ADR 0016: Phone layout

- Status: Accepted; the list of tabs is replaced by [ADR 0031](0031-more-tab-insights-and-motion.md)
- Date: 2026-11-29

## Context

On a 360px-wide Android phone (a Realme 7 Pro in Chrome) the app was hard to use, though the
end-to-end tests passed on their 412px "phone" project:

- The pill tabs ran off the right edge. "Projects" was cut in half and Metrics was hidden.
- The header took two rows (name, Settings link, Log out button).
- Two large Edit and Delete buttons beside each row squeezed short titles onto three lines.
- Metric history listed up to 90 values, and the add forms sat below long lists.

## Decision

The `sm` breakpoint (640px) separates phone layout from the wider one. Below it:

- **Navigation is a bar fixed to the bottom** with an icon and label for each of the five screens.
  It is the same `nav` element as the wider pill tabs, restyled, so screen readers meet it once.
  The page gets bottom padding so the bar never covers content, plus the safe-area inset for
  phones with a gesture bar.
- **The header is one row**: the logo and a gear icon link named "Settings". From `sm` up the
  user's name and the word "Settings" show beside it.
- **The gear is a switch.** It opens Settings; pressed again ("Close settings") it returns to the
  exact screen it was opened from, including `?date=` or `?month=`, or to Today when Settings was
  opened directly.
- **Log out lives in Settings**, in an Account card that also shows the name and email, at every
  width. Settings is one column of cards on phones (with full-width controls) and two from `md` up.
- **The Money card puts Income and Spent side by side**, with Net across the width under them.
- **Scrolling stops above the tab bar.** `scroll-padding-bottom` on phones keeps a focused or
  scrolled-to element from hiding under the bar (WCAG 2.4.11).
- **Row actions are small text buttons under the title** (`RowActions`), still 44px tall.
- **Metric history shows the newest 7 values** and a "Show all N values" button.
- **Today and Money get a "New activity" / "New transaction" button** under the summary card, at
  every width. It opens the add form in place (`NewEntryCard`) with the cursor in its first text
  field; saving or Cancel closes it. The forms are no longer always open at the bottom.
- **The Plans overview tiles are the status filters** (pressing the chosen one again shows all), so
  the counts are not shown twice.

A browser test (`tests/e2e/specs/small-phone.spec.ts`) visits every screen at 360 × 800 and fails if
a page scrolls sideways or a tab or the Settings link is off screen. It compares the page width with
the screen width, not `innerWidth`: on a phone `innerWidth` grows with an over-wide page, because
the browser zooms out, so it would hide exactly the bug the test looks for.

## Consequences

- Logging out takes two taps instead of one. It is rare, and the header stays one row.
- Icons are hand-drawn inline SVGs in `src/components/icons.tsx`. No icon library was added.
- A new screen added to the tab bar has to fit five-plus items at 360px. A sixth tab would need a
  rethink, such as a "More" tab.
