# ADR 0026: How the mobile app signs in

- Status: Accepted
- Date: 2026-12-12
- Amends: [ADR 0003](0003-authentication-and-sessions.md) and [ADR 0015](0015-sign-in-rate-limit-feedback.md)

## Context

The native app (Phase 2 of the [mobile plan](../MOBILE_APP_PLAN.md)) cannot sign in the way the
website does:

- Sessions live in httpOnly cookies (ADR 0003). A native app has no browser cookie jar it can rely
  on, and it should keep its tokens in the phone's secure storage instead.
- Sign-up and password reset pass a single-use **ticket** from the code step to the password step
  in a cookie as well.
- The API refuses `/v1` calls that do not carry the website's origin secret (ADR 0012). A secret
  built into an app can be extracted, so the app must not carry it.
- Sign-in attempts are limited per IP (ADR 0015). Many phones on one mobile network share an IP, so
  strangers could use up each other's attempts.

## Decision

### The app calls the website's `/v1` proxy

The app sends every request to `https://<web domain>/v1/...`, exactly like the browser. The
website's proxy (`apps/web/src/proxy.ts`) already forwards all headers, adds the origin secret and
the caller's IP. The API keeps its single entrance and needs no new way to tell callers apart.

A separate public entrance for the app was rejected: it would need app attestation (App Attest,
Play Integrity) to stop abuse, which is more moving parts for one person to run.

### The app asks for its session in the body

A request header, declared in the contract, marks a mobile call:

```
X-Meridian-Client: mobile
```

The endpoints that hand out or use a session or ticket behave like this:

| Endpoint                                                      | Website (no header)       | Mobile (header set)                                    |
| ------------------------------------------------------------- | ------------------------- | ------------------------------------------------------ |
| `login`, `complete-registration`, `password-reset/confirm`    | session cookies, user     | user plus `session` in the body, no cookies            |
| `account/password` (change password)                          | new session cookies, user | user plus the new `session` in the body                |
| `verify-email`, `password-reset/verify`                       | 204, ticket cookie        | 200 with `{ "ticket": "..." }`                         |
| `complete-registration`, `password-reset/confirm` (ticket in) | ticket cookie             | `ticket` field in the request body                     |
| `refresh`                                                     | 204, rotated cookies      | 200 with the rotated `session`; token sent in the body |
| `logout`                                                      | refresh cookie            | `refreshToken` field in the request body               |

- `session` holds `accessToken`, `accessTokenExpiresAt`, `refreshToken` and
  `refreshTokenExpiresAt`. Lifetimes stay as they are: 15 minutes and 30 days.
- Every other endpoint accepts `Authorization: Bearer <access token>`. When the header is present
  the API uses it and ignores the access cookie; browsers never send it. An `Authorization`
  header in any other shape is a 401, so a broken client fails loudly instead of falling back to a
  cookie.
- Tokens are never put in the body for the website. Keeping them out of reach of page scripts is
  the reason the website uses httpOnly cookies.

Separate `/v1/auth/mobile/*` endpoints were rejected: they would copy six endpoints and their tests
for a difference that is only in how tokens travel.

### Rotation and revocation do not change

- The refresh token stays single-use and rotating, with the same family and reuse detection
  (ADR 0003). Each phone login is its own family, so logging out on the phone leaves the website
  signed in, and the other way round.
- Logout, password change, password reset and account deletion revoke phone sessions too, because
  revocation already works per token family.
- CSRF needs nothing new: a bearer token is never sent automatically by a browser.

### On the phone

- Tokens are kept with `expo-secure-store` (Keychain on iPhone, Keystore on Android), never in
  plain app storage.
- The app's API client refreshes once on a 401 and retries, sharing one refresh between concurrent
  requests, as the web client does. If refresh fails, it deletes the tokens and shows sign-in.

### Sign-in limits per account as well as per IP

- A second limiter on the credential endpoints counts attempts per email address, 10 per 15
  minutes (`AUTH_ACCOUNT_RATE_LIMIT`). It stops guessing at one account from many addresses.
  Account changes (`/v1/me/password`, email change, deletion) count against the signed-in user
  instead, and the password step that only carries a ticket is left to the per-IP limit.
- With that in place, the per-IP limit (`AUTH_CREDENTIALS_RATE_LIMIT`) goes from 20 to 60 per 15
  minutes, so people behind one mobile network's IP do not lock each other out.
- The 429 message and the `RateLimit` header (ADR 0015) stay the same. The account limiter names
  its own policy, `account`, so the app and the website can show whichever limit is closer.

## Consequences

- Anyone who knows an email can use up that account's 10 attempts and lock its owner out of
  sign-in for up to 15 minutes. That is the usual price of a per-account limit, and it is shorter
  than the guessing it prevents.
- The contract gains the `X-Meridian-Client` header, a `Session` schema, a bearer security scheme
  and optional body fields. The website's generated types change shape but it keeps using cookies.
- The choice between cookies and body lives in one place, `apps/api/src/http/client-session.ts`.
  The auth and account controllers call it and do not branch themselves.
- Integration tests cover each endpoint both ways, plus bearer tokens that are missing, expired,
  reused or revoked, and the per-account limit.
- A stolen phone with an unlocked app is signed in for up to 30 days. Biometric unlock (Phase 2,
  later) is the answer to that, not shorter tokens.
- The app depends on the website being up. That is already true for the API's secret, and both run
  on Vercel's uptime.
