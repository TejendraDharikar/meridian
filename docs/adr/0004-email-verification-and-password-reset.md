# ADR 0004: Email verification and password reset with 6-digit codes

- Status: Accepted; flows superseded by [ADR 0005](0005-verify-code-before-choosing-a-password.md)
- Date: 2026-11-28

## Context

Accounts should belong to someone who controls the email address, and users need a way back in
when they forget their password. The owner chose emailed one-time codes (not links) for both, and
that unverified users cannot log in.

## Decision

### Flows

- **Sign-up:** `POST /v1/auth/register` creates an account with `emailVerifiedAt = null` and emails
  a code (202, no session). `POST /v1/auth/verify-email` checks the code, sets `emailVerifiedAt` and
  starts the first session.
- **Signing up again before verifying** replaces the pending name and password instead of returning
  409, so nobody can block an address by registering it first. A verified address still gets 409.
- **Login with an unverified email** and the correct password returns 403 with problem type
  `urn:meridian:problem:email-not-verified` and emails a fresh code. A wrong password stays 401,
  so an unverified account is not revealed to someone without its password.
- **Forgot password:** `POST /v1/auth/password-reset/request` always answers 202.
  `POST /v1/auth/password-reset/confirm` sets the new password, revokes every refresh token of the
  user (`revokedReason = PASSWORD_RESET`), marks the email verified (the code proves ownership) and
  starts a new session.

### Codes

| Rule            | Value                                 | Why                                                |
| --------------- | ------------------------------------- | -------------------------------------------------- |
| Format          | 6 digits from `crypto.randomInt`      | Easy to type; phones offer one-tap autofill        |
| Lifetime        | 10 minutes                            | Long enough to switch to the mail app              |
| Wrong guesses   | 5 per code, then the code is dead     | 5 in a million chance per code                     |
| Resend cooldown | 1 code per minute per purpose         | No inbox flooding                                  |
| Daily cap       | 10 codes per user per purpose per day | Caps total guesses at ~50/day even across many IPs |
| Storage         | HMAC-SHA256 with `CODE_HASH_SECRET`   | A plain hash of 6 digits reverses instantly        |
| Binding         | HMAC input is `userId:purpose:code`   | A sign-up code cannot reset a password             |

Only the newest unconsumed code per user and purpose is valid; issuing a new one retires the old.
Code timestamps come from the app clock (not MySQL's `NOW()`), because cooldowns compare against it.
Every failure returns the same message, so a caller cannot tell an expired code from a wrong one.

### Not revealing accounts

Resend and reset requests answer 202 whether or not the account exists. Emails are sent in the
background after the database write, so the response time does not depend on SMTP either.
A failed send is logged (without the address or code) and the user can ask again.

### Email delivery

- `nodemailer` over SMTP, behind an `EmailSender` interface (tests use an in-memory recorder).
- Development and CI use **Mailpit** (`docker-compose.yml`): every email lands in a local inbox at
  `http://localhost:8025`, and Playwright reads codes from Mailpit's API.
- Production sets `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and
  `EMAIL_FROM` for a real provider (Phase 9).

### Service split

`AuthService` had grown to cover every flow, so it was split by responsibility: `SessionService`
(start, rotate, end sessions), `AuthService` (login), `RegistrationService`, `PasswordResetService`,
`VerificationCodeService` (issue and check codes) and `CodeMailer`.

## Consequences

- Users need working email to sign up; local development needs `pnpm db:up` (MySQL and Mailpit).
- Existing accounts were marked verified by the migration so nobody is locked out.
- Background sending loses an email if the process dies mid-send; the user can request a new code.
  A durable outbox is not worth it for now.
