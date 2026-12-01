# ADR 0014: Forgot password reports unknown emails

- Status: Accepted
- Date: 2026-11-29
- Supersedes: the password reset part of "Not revealing accounts" in
  [ADR 0004](0004-email-verification-and-password-reset.md)

## Context

`POST /v1/auth/password-reset/request` answered 202 for every address, so a stranger could not use
it to learn who has an account. The cost fell on the owner: a mistyped email looked like success,
and the code never arrived. Sign-up already answers 409 for an address that finished sign-up, so
the same fact was available there anyway.

## Decision

- The reset request answers **404** ("No account uses this email.") when no account uses the
  email, and 202 as before otherwise. An account that never finished sign-up counts as existing,
  because a reset completes it (ADR 0005).
- The web app keeps the form, clears the email field and shows a note under it naming the
  address, with a link to create an account with that address.
- The code step no longer has an editable email field. It shows the address the code went to and
  a "Change email" link back to step 1 of the same flow (sign-up or reset), with the address
  prefilled.
- The resend endpoint for sign-up codes still answers 202 for every address. It is not changed.

## Consequences

- Anyone can check whether an email has an account here. The existing per-IP rate limit on auth
  endpoints and the resend cooldown keep that slow.
- If the app ever has users other than the owner, reconsider this: going back means restoring the
  always-202 answer and the "If an account exists" wording on the code step.
