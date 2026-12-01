# ADR 0011: Theme, accessibility checks, error states and CSV export

- Status: Accepted
- Date: 2026-11-29

## Context

Phase 8 polished the app: motion, dark mode, an accessibility pass, empty and error states, and a
CSV export of all data. Several choices here are easy to undo by accident later.

## Decision

### Theme

- **The choice lives in this browser only (owner's call).** It is saved in `localStorage` as
  `system`, `light` or `dark`, with no API or database change. Each device keeps its own choice.
- **No flash.** An inline script in `<head>` (`THEME_BOOT_SCRIPT` in `lib/theme.ts`) sets
  `data-theme` on `<html>` before the first paint. `ThemeSync` then follows device changes while the
  choice is "system" and picks up changes made in other tabs. The web app sends no CSP header; if
  one is added, this script needs a nonce or hash.
- **Colours are swapped, not duplicated.** Components use colour roles (`ink`, `surface`,
  `background`, `accent`), and `[data-theme="dark"]` redefines those roles. Three roles were added:
  - `hero`: the dark cards. They stay dark in both themes, with a faint edge in dark mode.
  - `on-accent` and `on-danger`: text on filled buttons. The dark accent is a bright teal, so the
    text on it turns dark.
  - Selected pills (the active tab, filters, the toggle) use `bg-ink text-surface`, so they invert
    with the theme.
- **Contrast was calculated for every text pair in dark mode;** the lowest is 6.5:1.
  `global-error.tsx` replaces the root layout, so it brings its own stylesheet and boot script.

### Motion

- **Tab switches stagger each screen's sections in** (`(app)/template.tsx` and the
  `stagger-entrance` utility). The animation uses `backwards` fill: a transform left behind after
  the animation would make the section the reference point for `position: fixed` children, which
  would knock the Projects drag preview out of place.
- **Reduced motion stops everything**, including `transition-colors` fades that have no
  `motion-safe:` prefix. A global rule makes every animation and transition end at once on its
  final state.

### Accessibility

- **`@axe-core/playwright` (dev only, approved) runs WCAG 2.2 A/AA checks** on the sign-in pages,
  every screen and the 404 page, in light and dark, on desktop and phone. Scans run under reduced
  motion so nothing is caught mid-fade. Its first run found two problems, now fixed: the header
  link was 4.35:1 on the page background, and the plan filter pills' names did not match their
  visible text.
- **A "Skip to content" link** is the first Tab stop and moves focus to `<main>`.

### Error and empty states

- **One `LoadError` component** (with a `hero` variant) is the alert-plus-"Try again" block for
  every failed load, including the Today and Money heroes.
- **Crash and 404 pages:**
  - `(app)/error.tsx` keeps the header and tabs, so the user can still navigate away.
  - `error.tsx` covers the sign-in pages.
  - `global-error.tsx` covers a crash in the root layout.
  - `not-found.tsx` returns a real 404 status. Error pages never show the error text.

### CSV export

- **One CSV per kind of data (owner's call)** at `GET /v1/export/{dataset}`, with `dataset` one of
  `activities`, `transactions`, `plans`, `projects`, `metric-entries`. No zip library, and each
  file opens straight in a spreadsheet.
- **Format:**
  - RFC 4180 with CRLF line ends and a UTF-8 byte order mark, so Excel shows Devanagari correctly.
  - Sent as a `no-store` attachment named `meridian-{dataset}-{user's today}.csv`.
- **Contents:**
  - Money is written in normal units next to its currency code, using each currency's decimal
    places. The conversion uses bigint, so it is exact.
  - Deleted transactions are left out.
  - Plan status is as of the user's today, like the Plans screen.
- **Formula injection guard.** A text cell starting with `=`, `+`, `-`, `@`, tab or carriage return
  gets a leading apostrophe. Numbers are never guarded, so a value of -2.5 stays a number.
- **The web app downloads through the API client, not a plain link,** so an expired access token
  is refreshed first instead of the download failing with 401.

## Consequences

- A theme choice does not follow the user to a new device. Moving it to the user's account later
  needs a `theme` column and a cookie copy, so the boot script can still apply it before the first
  paint.
- Export reads all of one dataset into memory. That is fine for one person's data. If files get
  large, stream the rows instead.
