# ADR 0012: Hosted deployment on Vercel, Render and Neon

- Status: Accepted
- Date: 2026-11-29

## Context

Phase 9 deploys Meridian for one user now, on free plans where possible, with a later move to a
VPS when it opens to the public. The owner's domain is managed in Cloudflare. The build prompt
planned a VPS with Docker Compose; the owner chose hosted services instead for now.

## Decision

- **Where things run, all in Singapore** (the closest region to Nepal that all three offer):
  - **Vercel** runs the web app (`apps/web/vercel.json`: region `sin1`).
  - **Render** runs the API from `apps/api/Dockerfile` on the free plan.
  - **Neon** runs Postgres on the free plan. It wakes by itself when a query arrives, unlike Aiven's
    free plan, which powers off when idle and stays off (ADR 0013).
  - **Brevo** sends email.
- **Email over HTTPS.** Render's free plan blocks outgoing SMTP ports, so production uses Brevo's
  HTTPS API (`EMAIL_TRANSPORT=brevo-api`). Brevo cannot embed images, so emails link the logo from
  the web app (`EMAIL_LOGO_URL`). SMTP stays for development and a future VPS.
- **The API only accepts the web app.** Render gives the API a public address, where anyone could
  fake `X-Forwarded-For` and dodge the login rate limit.
  - The web app forwards `/v1` from `src/proxy.ts`. It adds `ORIGIN_SECRET` and the browser's IP,
    after dropping any copies the browser sent.
  - The API answers 403 to `/v1` calls without the secret (compared in constant time) and
    rate-limits by the forwarded IP. Health checks stay open.
  - The secret is required in production. As a side effect, the API address became a runtime
    setting instead of a build-time rewrite.
- **Deploys are a button.** `vercel.json` turns off Git deploys, and Render's auto-deploy is off.
  The "Deploy production" workflow refuses commits whose CI did not fully pass, then:
  1. applies migrations;
  2. deploys that exact commit on Render through its API and waits for `/readyz`;
  3. builds and deploys the web app with a pinned Vercel CLI;
  4. smoke-tests the login page, the proxy (401) and the API's refusal of direct calls (403).

  Rollback is the same button with an older commit, so migrations must stay compatible with the
  previous release.

- **Backups.**
  - A nightly workflow dumps the database with Postgres 17's `pg_dump` and checks the dump can be
    read.
  - The dump is encrypted to the owner's `age` public key and kept as a 90-day GitHub artifact.
    This needs no extra account; Cloudflare R2 needed a payment card.
  - Only the owner's offline private key can decrypt a backup.
  - `restore.sh` refuses to run without `--replace-all-data`, and CI restores a seeded backup and
    compares every table's row count.
  - Neon's point-in-time restore covers recent mistakes.
- **Deferred to the VPS move:** a web Dockerfile and a production Compose file. Files nobody runs
  break unnoticed, so they wait until they are used.

## Consequences

- After about 15 idle minutes, the first request waits for Render (up to a minute) and Neon (about
  a second) to wake. Acceptable for one user; a paid Render instance removes it. ADR 0024 keeps
  the API awake with an external ping.
- Free-plan limits apply: Neon gives 1 GB of storage and 100 compute-hours a month; GitHub
  artifacts count against the account's storage.
- Rate-limit counters live in the single API instance's memory (ADR 0003). Scaling the API out
  would need a shared store.
- The owner holds the only backup key. Losing it makes every backup unreadable, which the runbook
  stresses.
- Setup and day-to-day steps are in [the runbook](../RUNBOOK.md).
