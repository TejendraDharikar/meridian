# AI roadmap

A plan for adding AI to Meridian later. Nothing here is built yet. When a phase starts, its
decisions go into an ADR in `docs/adr/`, and this file is updated to point at it.

Prices and model names were checked on 2026-11-29. Check them again before starting.

## Why AI, and what for

Meridian only works if logging stays fast. A tracker that takes 30 seconds per entry gets abandoned.
AI should therefore do two things:

1. **Make logging faster:** turn one typed sentence into a filled-in form.
2. **Explain the data back:** short reviews that point out what changed.

Out of scope: a general chat assistant, AI-written plans, and anything that saves data without
the user confirming it.

## Principles

- **Suggest, never save.** The AI fills in a form, and the user presses Save. A wrong guess costs
  one tap to fix.
- **Send the minimum.** Only what a request needs: the typed sentence, category names, today's date
  and the currency. No history, balances or other users' data. Reviews send totals, not individual
  rows.
- **The API is the only caller.** The browser never holds the key or talks to the model provider.
- **Off by default.** When `ANTHROPIC_API_KEY` is not set, AI endpoints answer 404 and the UI hides
  every AI control.
- **Same rules as everything else:** contract first, a service behind an interface, tests with a
  fake model, an ADR per phase.

## Phases

### Phase A: Quick add for money

A version without AI is built on the website ([ADR 0036](adr/0036-quick-add-without-ai.md)). See how
many lines it leaves open before paying for a model.

The user types a line such as "spent 450 on momo at lunch". The form opens filled in:

| Field    | Value                              |
| -------- | ---------------------------------- |
| Type     | Expense                            |
| Amount   | 45000 (paisa, NPR 450)             |
| Category | Food (picked from the user's list) |
| Date     | today, in the user's time zone     |
| Note     | "momo at lunch"                    |

Why money first: money entries are the most frequent, and amount, category and date are easy to
check at a glance.

Done when:

- A quick-add box opens the existing transaction form with the suggested values.
- An unknown category or an unclear amount leaves that field empty instead of guessing.
- The API validates the suggestion against the contract before returning it.
- Tests run against a fake model: a good sentence, an empty answer, a malformed answer, the
  provider being down, and the daily cap being reached.

### Phase B: Quick add for activities, metrics and plans

The same box decides what kind of entry the sentence is:

- "ran 5 km this morning, 32 min" becomes an activity and a metric entry.
- "dentist next Friday 3pm" becomes a plan.

When it cannot tell, it asks the user to choose instead of guessing.

### Phase C: Weekly review

A version without AI is built on the website ([ADR 0037](adr/0037-weekly-review-without-ai.md)). It
compares totals, but not categories or stuck projects.

A short summary every Sunday, shown on Today and optionally emailed through Brevo:

> You spent 18% more on food than last week. Gym 3 of 4 planned days. "Website redesign" has been
> in Ongoing for 3 weeks.

- The API computes the totals itself (spend per category, activity counts, metric trends, stuck
  projects) and sends only those numbers. The model writes the words, not the maths.
- It runs from a scheduled job, like the nightly backup.

### Phase D (maybe): Ask your data

Questions such as "how much did I spend on transport in October?". The model calls existing
read-only API services as tools. This is more work and more risk, so it waits until A to C have
proven useful.

## How it fits the code

```text
web quick-add box
  → POST /v1/assist/parse          (contract: packages/contract/openapi.yaml)
    → AssistController
      → AssistService               (builds the request, validates the answer)
        → LanguageModel interface   (injected; a fake in tests)
          → ClaudeLanguageModel     (the only file that imports @anthropic-ai/sdk)
```

- **Contract:** the parse endpoint returns the same shapes as the existing create requests, for
  example `CreateTransactionRequest`, with every field optional. The web form already knows how to show
  them.
- **Structured outputs:** ask the model for JSON matching that schema (`output_config.format`). The
  service still validates it with the contract's types and drops fields that fail.
- **Config:** `ANTHROPIC_API_KEY` (optional), `AI_DAILY_REQUEST_LIMIT` (per user), and
  `AI_MODEL` (default below). All three go through the env validation in `apps/api/src/config/env.ts`.
- **Limits:** a per-user daily cap stored in the database, plus the existing per-IP rate limit.
  Over the cap: 429 with the same "Try again in N minutes" style.
- **Errors:** when the provider is down or slow, quick add says so and the user fills the form by
  hand. The rest of the app never depends on the model.
- **Logging:** log the model, token counts and duration. Never log the typed sentence or the answer.

## Model and cost

| Use                    | Model                                 | Price per 1M tokens (in / out) | Rough cost                |
| ---------------------- | ------------------------------------- | ------------------------------ | ------------------------- |
| Quick add (low effort) | Claude Opus 5.5 (`claude-opus-5-5`)   | $4 / $20                       | about $0.01 per entry     |
| Weekly review          | Claude Opus 5.5                       | $4 / $20                       | about $0.05–0.10 per week |
| Cheaper quick add      | Claude Haiku 5.5 (`claude-haiku-5-5`) | $0.10 / $0.50                  | about $0.0003 per entry   |

- Start on Opus 5.5 with `output_config.effort: "low"` for quick add. Move quick add to Haiku 5.5
  only if a test set of real sentences shows it is just as accurate.
- At 20 entries a day, quick add on Opus 5.5 costs roughly $6 a month.
- Prompt caching will not matter at this size, because the prompts are small. Revisit it if a phase
  sends large, repeated context.
- Opus 5.5 does not accept forced tool choice or assistant prefill. Use structured outputs to get
  JSON back.

## Privacy

- Spending details leave Meridian and reach Anthropic. Read Anthropic's current data retention terms
  before turning AI on, and record the decision in the phase's ADR.
- Send only what the principles above allow, and say on the quick-add box that the text is sent to
  an AI service.
- Data export and account deletion are unchanged: nothing AI-related is stored except the daily
  request count.

## Before starting

- [ ] Create an API key with a monthly spend limit, store it on Render, and write the key's rotation
      steps in `docs/RUNBOOK.md`.
- [ ] Collect 30 to 50 real sentences, with the expected form values, as a test set for accuracy.
- [ ] Write the ADR for Phase A.

## Open questions

- Should quick add also accept a photo of a receipt? It's useful, but it sends more data.
- Should the weekly review be opt-in per user? Probably yes.
- What should happen to amounts in another currency ("$20 on Steam")? Convert to the account's
  currency, or record it as typed? ADR 0007 lets an account hold several currencies only after its
  currency setting changes, so recording other currencies would need a decision of its own.
