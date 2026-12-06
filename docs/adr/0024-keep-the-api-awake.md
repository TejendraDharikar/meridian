# ADR 0024: Keep the API awake with an external ping

- Status: Accepted
- Date: 2026-12-06

## Context

ADR 0012 accepted that Render's free plan puts the API to sleep after about 15 idle minutes. In
practice the first visit after a quiet spell waits up to two minutes, which makes the app feel
broken. A paid Render instance fixes this, but costs money for a single user.

## Decision

- **cron-job.org calls `GET /healthz` every 5 minutes.** Render counts the request as traffic, so
  the API never reaches the 15-minute idle limit. No code changes are needed.
- **`/healthz`, never `/readyz`.** `/readyz` queries the database. Pinging it would keep Neon
  running all month (about 730 hours) against the free plan's 100 compute-hours. `/healthz` only
  shows the process is up, so Neon still sleeps and wakes in about a second when a query arrives.
- **Not a GitHub Actions schedule.** GitHub often starts scheduled runs 10 to 30 minutes late or
  skips them under load, and turns schedules off after 60 days without repository activity. Both
  would let the API fall asleep.

## Consequences

- One always-on free Render service uses about 744 of the 750 free instance-hours a month. A second
  free Render service would exceed that limit.
- Render can still restart the instance for a deploy or maintenance, so an occasional slow request
  remains.
- The ping depends on an outside service. If it stops, the app returns to ADR 0012's behaviour:
  slow, but working.
- A paid Render instance makes this unnecessary; remove the cron job then.
