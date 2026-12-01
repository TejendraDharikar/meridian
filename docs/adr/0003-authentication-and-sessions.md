# ADR 0003: Authentication, sessions and the same-origin API proxy

- Status: Accepted
- Date: 2026-11-28

## Context

Meridian needs email and password login that is safe today for one user and ready for many.
The spec asks for argon2 hashing, a short-lived access token and a rotating refresh token in
httpOnly cookies, rate limits on auth routes, and a protected layout on the web.

## Decision

### Tokens and cookies

| Cookie             | Contents                    | Lifetime   | Flags                                              |
| ------------------ | --------------------------- | ---------- | -------------------------------------------------- |
| `meridian_access`  | HS256 JWT, `sub` = user ID  | 15 minutes | httpOnly, `SameSite=Lax`, `Path=/`, Secure in prod |
| `meridian_refresh` | 32 random bytes (base64url) | 30 days    | httpOnly, `SameSite=Strict`, `Path=/v1/auth`       |

- JWTs are signed with `jose` using `ACCESS_TOKEN_SECRET` (at least 32 characters; the API refuses
  to start with the `.env.example` placeholder).
- Only the SHA-256 hash of a refresh token is stored. SHA-256 is enough because the token is 256
  random bits; a slow hash such as argon2 is only needed for low-entropy secrets like passwords.
- Passwords are hashed with argon2id. Login with an unknown email still verifies against a dummy
  hash, so response time does not reveal which emails are registered.

### Rotation and reuse detection

- Every refresh revokes the presented token (`revokedReason = ROTATED`) and issues a new one in the
  same **family** (one family per login). The swap is one transaction with a conditional update, so
  of two simultaneous refreshes exactly one wins.
- Presenting a rotated token **more than 10 seconds** after its rotation means it was probably
  copied, so the whole family is revoked (`REUSE_DETECTED`) and every holder must log in again.
- Inside the 10-second grace window the request just gets a 401. This stops two browser tabs that
  refresh at the same moment from logging each other out. The web client also shares one refresh
  between concurrent requests in the same tab.
- Logout revokes the family (`LOGOUT`). Other devices (other families) stay logged in.

### Same-origin API proxy

The web app forwards `/v1/*` to the API (a Next.js rewrite to `API_INTERNAL_URL`). The browser
only ever talks to the web origin, so:

- cookies are first-party and need no `Domain` attribute;
- browser requests need no CORS (the API's CORS allow-list stays as defence in depth);
- the protected layout can rely on the API client: on a 401 it refreshes once and retries, and if
  that fails it clears the query cache and redirects to `/login`.

### CSRF

No CSRF tokens. Cross-site requests cannot carry the session: the access cookie is `SameSite=Lax`
(not sent on cross-site POST/PATCH/DELETE) and the refresh cookie is `SameSite=Strict`. Every body
must be `application/json` (enforced by the contract validator), which a cross-site HTML form cannot
send. Revisit if the API is ever called from another site.

### Rate limiting and client IPs

- Login and register: 10 per IP per 15 minutes. Refresh: 60. Both configurable
  (`AUTH_CREDENTIALS_RATE_LIMIT`, `AUTH_REFRESH_RATE_LIMIT`). Over the limit: 429 problem details
  with `Retry-After`.
- Counts are kept in memory, which is correct for one API instance. Running several instances needs
  a shared store (for example Redis); that is a Phase 9+ decision.
- The API trusts only the local Next.js hop (`TRUST_PROXY=loopback`). We verified that Next.js passes
  an incoming `X-Forwarded-For` through but does not add the client address itself. **Production
  must therefore put a reverse proxy (TLS terminator) in front of the web app that sets
  `X-Forwarded-For`**; otherwise every user shares one rate-limit bucket. Express takes the rightmost
  untrusted address, so a client cannot spoof its way around the limit when the proxy appends.

### Validation of request bodies

`express-openapi-validator` checks every body against the contract before handlers run, so
controllers read bodies through one typed helper (`getContractBody`) instead of re-validating.
Business rules that the contract cannot express (real time zone, real currency, unique email) live
in the services.

## Consequences

- Stolen refresh tokens have a short useful life and trigger revocation when the real user refreshes.
- A user with two tabs open may occasionally see one extra 401 that the client retries transparently.
- Phase 9 must add a reverse proxy that sets `X-Forwarded-For`, TLS for MySQL, and decide on a shared
  rate-limit store if the API is scaled out.
