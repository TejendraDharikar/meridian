# ADR 0015: Tell users about the sign-in rate limit

- Status: Accepted
- Date: 2026-11-29
- Amends: "Rate limiting and client IPs" in [ADR 0003](0003-authentication-and-sessions.md)

## Context

Every sign-in request (login, sign-up, code checks, resends, each password reset step) shares one
per-IP limit of 10 per 15 minutes. A sign-up or reset alone takes three requests, so a few typos
were enough to hit it, and the 429 said only "Try again later". The wait time was in a
`Retry-After` header that the web app did not read.

## Decision

- The default `AUTH_CREDENTIALS_RATE_LIMIT` is **20** per 15 minutes. Guessing stays impractical:
  a code dies after 5 wrong tries and passwords are hashed with Argon2.
- The 429 message says how long to wait: "Too many attempts. Try again in 12 minutes." (minutes,
  rounded up). The web app shows it under the form's last field in the warning colour, not in the
  red alert at the top, because waiting is not something the user did wrong.
- Each limiter names its policy (`credentials`, `refresh`) in the draft-8 `RateLimit` header, for
  example `"credentials"; r=3; t=540`. The web API client reads it from every response, and the
  auth layout shows "3 attempts left. The count resets in 9 minutes." once 3 or fewer remain.

## Consequences

- The policy name is shared by the API and the web app. Both files say so next to the constant.
- The note reflects the latest response the browser saw. Requests from another tab or device on the
  same IP are counted but not shown until this tab makes its next request.
