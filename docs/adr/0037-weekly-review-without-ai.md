# ADR 0037: The weekly review is written by rules

- Status: Accepted
- Date: 2026-12-26
- Builds on: [ADR 0031](0031-more-tab-insights-and-motion.md)

## Context

[The AI roadmap](../AI_ROADMAP.md) plans a short review of each week, written by a model from totals
the API works out. Insights already has those totals, and a few fixed sentences can say them.

## Decision

- **The website writes the review itself** from `GET /v1/insights` for the last full week, next to the
  week before. No model, no scheduled job and no API change.
- **It is a card on Today from Monday to Wednesday,** so a skipped day does not hide it. Closing it
  is remembered in the browser for that week. Logging out forgets it.
- **At most five sentences,** in a fixed order: activities, training, spending, income, then metrics,
  those with a goal first. What was not used is left out. With nothing logged there is no card.
- **It states facts.** No number is called good or bad, as in the rest of Insights.
- **It is an extra:** while loading, or when it cannot load, Today simply does not show it.
- **Insights opens on a week from its address** (`?week=`), so the card can link to the charts.

## Consequences

- Spending is compared in total only. By category it would need weekly category totals from the API.
- Money in a currency other than the account's is left out, as in Insights.
- The Android app does not show it yet.
