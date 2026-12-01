# ADR 0005: Verify the emailed code before choosing a password

- Status: Accepted
- Date: 2026-11-28
- Supersedes: the "Flows" section of [ADR 0004](0004-email-verification-and-password-reset.md)

## Context

ADR 0004 asked for the password on the same screen as the email (sign-up) or the code (reset).
The owner wants the code verified first and only then the password entered, for both flows.

## Decision

Both flows have three steps. Each step is its own screen and endpoint.

| Step | Sign-up                                | Forgot password                        |
| ---- | -------------------------------------- | -------------------------------------- |
| 1    | `POST /v1/auth/register` (name, email) | `POST /v1/auth/password-reset/request` |
| 2    | `POST /v1/auth/verify-email` (code)    | `POST /v1/auth/password-reset/verify`  |
| 3    | `POST /v1/auth/complete-registration`  | `POST /v1/auth/password-reset/confirm` |

- **Ticket between steps 2 and 3.** A correct code is exchanged for a 256-bit random ticket in an
  httpOnly, `SameSite=Strict` cookie (`meridian_ticket`, path `/v1/auth`, 15 minutes). Only its
  SHA-256 hash is stored, on the code row (`VerificationCode.ticketHash`, `verifiedAt`). Step 3
  spends the ticket with a conditional update, so it works once. A sign-up ticket cannot be spent on
  a reset, and asking for a new code retires an unspent ticket.
- **No password until verified.** `User.passwordHash` is null until step 3. Sign-up step 2 sets
  `emailVerifiedAt`. An account without a password cannot log in and gets the same 401 as an unknown
  email, so the old "unverified login" 403 is gone. Starting sign-up again for an address that never
  chose a password refreshes the name and sends a new code; a finished account gets 409.
- **Password reset** on an account that never finished sign-up completes it (the code proves the
  email).
- The migration clears the password of sign-ups left half-finished by the old flow, so they start
  again; finished accounts are untouched.
- The web app has `/register` → `/register/verify` → `/register/password` and
  `/forgot-password` → `/forgot-password/verify` → `/forgot-password/new-password`, built from one
  shared code step and one shared password step. An expired ticket shows "Start again".

### Concurrency fix found by the end-to-end tests

Parallel sign-ups deadlocked in MySQL (`P2034`). Storing a code retires the user's older codes (an
update over an index range) and inserts the new one. Under REPEATABLE READ the range update also
locks the index gap where every new user's rows land, because ids are time-ordered. That transaction
now runs at READ COMMITTED (`src/db/transactions.ts`), which locks only changed rows. Refresh-token
rotation updates one row by primary key and was verified not to need it.
`tests/integration/concurrency.test.ts` writes for 12 users at once and guards both paths.

## Consequences

- One more request per flow, but a mistyped code is caught before the user types a password.
- If the user takes more than 15 minutes on step 3, they restart from step 1.
