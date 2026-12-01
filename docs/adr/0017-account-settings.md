# ADR 0017: Account settings: password, email and deleting the account

- Status: Accepted
- Date: 2026-11-30

## Context

Users could not change their password or email from inside the app, or delete their account. Each
of these is expected once people other than the owner sign up, and each can lock someone out or
hand an account to someone else if done carelessly.

## Decision

### Endpoints (all need a session, the current password, and share the sign-in rate limit)

| Endpoint                   | Does                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `POST /v1/me/password`     | Sets a new password, ends every session (`PASSWORD_CHANGE`), starts a new one here     |
| `POST /v1/me/email`        | Emails a code to the new address (202). Nothing changes yet                            |
| `POST /v1/me/email/verify` | Checks the code and switches the account to the new address                            |
| `DELETE /v1/me`            | Deletes the user; cascading foreign keys remove every row they own; clears the cookies |

- **A wrong password is a 400 on its field** (`/body/currentPassword` or `/body/password`), not a 401. The session is valid, and a 401 would make the web app think the user was logged out.
- **The email-change code is bound to the new address.** Its HMAC input is
  `userId:EMAIL_CHANGE:newEmail:code`, so a code sent to one address cannot confirm another, and the
  pending address does not need storing. Step 2 sends the address again with the code. A clash with
  another account is checked in step 1 and again on write (409).
- **Notices:** after a password change the account's email gets "Your Meridian password was
  changed"; after an email change the old address gets "Your Meridian email was changed" naming the
  new one. Both end with what to do if it wasn't you. The API does not know the website's address,
  so they point to "Forgot password" on the login page instead of linking.
- Code emails and notices share one branded layout (`src/email/email-layout.ts`).
- The migration only adds the `PASSWORD_CHANGE` and `EMAIL_CHANGE` enum values, which the API
  running before the deploy can ignore.

### Web

Settings has an Account card (name, email, password, each with a Change button that opens its
form in place, then confirms) and a separate Danger zone card for deleting. The delete form lists
what goes, points to the CSV export first, mentions the backups and asks for the password. Login
then shows "Your account has been deleted".

## Consequences

- A deleted account's data stays in the encrypted nightly backups until they expire (up to 90
  days). The delete form says so. Restoring a backup would bring deleted accounts back; see the
  runbook.
- An email change asks for the password once; "Send a new code" reuses it from memory in the open
  form rather than asking again.
