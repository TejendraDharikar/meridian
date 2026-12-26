# ADR 0033: Plans, Projects and a More tab in the mobile app

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0028](0028-mobile-offline-changes.md),
  [ADR 0032](0032-mobile-gym-and-insights.md)

## Context

Plans and Projects were the last two website screens missing from the app. Its tab bar already held
five tabs, which is as many as fit.

## Decision

- **Insights, Plans and Projects open from a More tab,** which replaces the Insights tab. The bar
  keeps what is logged daily: Today, Gym, Money and Metrics. Log out moves to More, from the end of
  Money's list.
- **Both screens can be read offline but not changed.** The API does not accept phone-made IDs for
  plans and projects, so a resend could add one twice, and queued moves could clash with moves made
  on the website. Offline, a change fails at once, is undone on screen, and says so on the item.
- **A plan's status is worked out on the phone** from its dates, whether it is completed, and today.
  A saved list is then still right the next day. The rules are the website's, copied with their
  tests.
- **Projects move with buttons** (up, down, and to another section), not by dragging. The three
  sections are stacked on a phone, so a drag would have to scroll the page. Buttons also work with a
  screen reader, and need no gesture library.
- **Dates are picked with `@react-native-community/datetimepicker`,** which opens Android's own
  calendar. Expo ships it, and it has no install scripts. The version is the one Expo SDK 58 expects.
- **Moves and completions are sent one at a time,** in the order they were made, because the place a
  project moves to depends on the moves before it.

## Consequences

- Insights is one press further away than before.
- All plans and all projects are loaded at once. That suits the number a person keeps; thousands
  would need paging.
- Making changes offline later needs phone-made IDs in the API's create requests first.
