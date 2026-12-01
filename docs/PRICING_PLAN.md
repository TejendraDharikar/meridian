# Pricing plan

How Meridian could earn money once other people use it. Nothing here is built yet. When work starts,
the decisions go into an ADR in `docs/adr/`, and this file is updated to point at it.

Prices, fees and provider rules were written down on 2026-11-29 from what was known then. Check
every one of them before building, and get advice from an accountant on tax and registration. This
document is a plan, not legal or tax advice.

## Recommendation: free core, paid extras

**Everything needed to track your life stays free. Features that cost money to run are paid.**

| Model                      | Verdict | Why                                                                                                                               |
| -------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **Freemium (recommended)** | Yes     | A tracker is only useful with months of data. Free core tracking builds that habit; AI and deeper insights are a natural upgrade. |
| Paid only                  | No      | Nobody pays for a tracker before they know they'll keep using it.                                                                 |
| Free trial, then paid      | No      | 14 days is too short to see value in a habit tracker, and losing access to your own data feels like a hostage situation.          |
| Ads                        | No      | Ads next to someone's finances erode trust, and ad income at this size is negligible.                                             |
| One-time purchase          | No      | AI features cost money every month, so one payment cannot cover them.                                                             |

### Rules that keep it fair

- **Your data is never locked.** Free users keep full access to everything they've logged, and CSV
  export stays free forever.
- **No limit on core tracking.** Free users can add unlimited activities, transactions, plans,
  projects and metrics.
- **Downgrading loses features, not data.** A user who stops paying keeps every entry. Only the
  paid features stop working.

## What is free and what is paid

| Feature                                          | Free | Premium |
| ------------------------------------------------ | :--: | :-----: |
| Activities, money, plans, projects, metrics      |  ✓   |    ✓    |
| Charts for the current month and last 3 months   |  ✓   |    ✓    |
| CSV export                                       |  ✓   |    ✓    |
| Light and dark theme                             |  ✓   |    ✓    |
| Quick add from a typed sentence (AI)             |  –   |    ✓    |
| Weekly review (AI)                               |  –   |    ✓    |
| Charts and trends over any period (full history) |  –   |    ✓    |
| Budgets per category, with warnings              |  –   |    ✓    |
| Reminders and push notifications (mobile app)    |  –   |    ✓    |
| Ask your data (AI, later)                        |  –   |    ✓    |

The AI features are planned in [AI_ROADMAP.md](AI_ROADMAP.md) and reminders in
[MOBILE_APP_PLAN.md](MOBILE_APP_PLAN.md). Budgets are built
([ADR 0018](adr/0018-monthly-budgets-per-category.md)) and open to every account until paid plans
exist. Trends over 3, 6 and 12 months are built ([ADR 0020](adr/0020-money-trends.md)) and also
open to everyone for now. Full-history charts beyond a year still need their own plan. Build at least two paid features before charging anything. One feature is not enough to
pay for.

## Prices

Starting point, to test with real users:

| Plan            | Nepal (NPR) | Elsewhere (USD) | Notes               |
| --------------- | ----------- | --------------- | ------------------- |
| Free            | 0           | 0               |                     |
| Premium monthly | NPR 399     | $3.99           |                     |
| Premium yearly  | NPR 3,499   | $29.99          | About 4 months free |

- Local prices matter: NPR 399 is an ordinary monthly app subscription in Nepal, while a straight
  conversion of a US price would not be.
- Offer the yearly plan prominently. It earns more per user, cuts payment fees, and people who pay
  yearly cancel less.

## Does the price cover the cost?

The cost that grows with each paying user is AI. Estimates from the AI roadmap:

| Item                        | Model            | Cost per user per month   |
| --------------------------- | ---------------- | ------------------------- |
| Quick add, 20 entries a day | Claude Opus 5.5  | about $6.00               |
| Quick add, 20 entries a day | Claude Haiku 5.5 | about $0.20               |
| Weekly review, 4 a month    | Claude Opus 5.5  | about $0.30               |
| Payment fees (assume 5–10%) | –                | about $0.20–0.40 on $3.99 |

**Heavy quick-add use on Opus 5.5 costs more than the premium price.** Before launch, pick one:

1. **Use Haiku 5.5 for quick add** if the accuracy test in the AI roadmap shows it's good enough.
   This is the likely answer. Total AI cost is then well under $1 per user.
2. **Include a monthly allowance**, for example 300 quick adds, then fall back to the normal form.
3. **Raise the price.** This is the least attractive option.

Hosting (Render, Vercel, Neon) is on free or entry tiers today. Recheck their prices once there are
about 100 active users, and before any marketing push.

## Taking payments

Nepal is the main market, and Nepali payers mostly use local wallets, not cards.

| Option                                                | For                             | Notes                                                                                                                                                                               |
| ----------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Khalti** or **eSewa**                               | Payers in Nepal                 | The usual way people in Nepal pay online. Needs a registered business. Check whether recurring payments are supported, or plan for yearly payments with an email reminder to renew. |
| **A merchant of record** (e.g. Paddle, Lemon Squeezy) | International card payers       | Handles card payments, sales tax and invoices for you. **Check that payouts to Nepal are supported** before choosing one.                                                           |
| Stripe directly                                       | –                               | Check availability: Stripe has not been open to businesses registered in Nepal.                                                                                                     |
| **App Store / Google Play billing**                   | Purchases inside the mobile app | Store rules usually require their own billing for digital subscriptions bought in the app, with a 15–30% fee. Check the current rules for Nepal.                                    |

Start with **one** provider for the main market (Khalti or eSewa) and add the others only when users
ask for them.

## How it fits the code

- **Data:**
  - A `Subscription` table: user, plan, status (`active`, `past_due`, `cancelled`, `expired`),
    current period end, provider and the provider's id.
  - Payment events stored as they arrive, so a repeated webhook is never applied twice.
  - Migrations are append-only, as always.
- **Entitlements in one place:**
  - An `EntitlementService` answers "can this user use quick add?".
  - Every paid endpoint checks it in the API. Hiding a button in the web app is not enough.
  - A paid feature a user cannot use answers 403 with a problem type such as
    `urn:meridian:problem:premium-required`, and the web app shows an upgrade prompt.
- **Webhooks:** each provider gets one webhook endpoint that verifies the signature, records the
  event and updates the subscription. The provider stays the source of truth for payment status.
- **Grace period:** a failed renewal keeps premium for 7 days while the provider retries, then
  downgrades.
- **Contract first:** `GET /v1/me/subscription` and the checkout endpoints go in `openapi.yaml`
  before any code.
- **Tests:** unit tests for entitlements and every status change, and integration tests for
  webhooks: a valid one, a repeated one, a bad signature, and one that arrives out of order.

## Before charging anyone

- [ ] Register the business and get a PAN/VAT number as required. Ask an accountant.
- [ ] Add terms of service, a privacy policy and a refund policy, linked from sign-up and checkout.
- [ ] Build at least two premium features, and test the AI cost per user with real use.
- [ ] Choose and integrate one payment provider, and test the full cycle with its sandbox:
      subscribe, renew, fail, cancel, refund.
- [ ] Add a `Plan` section to settings showing the current plan, renewal date and a cancel button.
- [ ] Write the ADR.

## Open questions

- Should early users get premium free for a year as thanks? It's cheap and builds goodwill.
- Family or shared plans? Meridian is personal today, so probably not yet.
- A student discount? Worth testing in Nepal.
