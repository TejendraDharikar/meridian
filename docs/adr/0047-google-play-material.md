# ADR 0047: What Google Play asks for

- Status: Accepted
- Date: 2027-01-02
- Builds on: [ADR 0012](0012-hosted-deployment.md), [ADR 0027](0027-mobile-app-structure.md) and
  [ADR 0038](0038-public-home-page-and-css-3d.md)

## Context

An app on Google Play needs a public privacy policy that the app links to, a web page on deleting an
account, answers about the data it collects, and store texts and images. Meridian holds money and
health data, so these answers matter more than usual.

## Decision

- **The policy and the deletion help are pages of the website,** open to everyone at `/privacy` and
  `/delete-account`. The app links to the policy in Settings and on the sign-up screen, so there is
  one text to keep right.
- **The policy says what the code does, also where it is not flattering:** deleted transactions stay
  hidden in the database until the account goes, and the data is not end-to-end encrypted.
- **The contact address is a setting, `CONTACT_EMAIL`,** not text in the repository. Without it the
  policy has no contact section, which is fine on a developer's computer and not in production.
- **The store texts, form answers and images live in `docs/store`,** so a change to what Meridian
  stores can change the code, the policy and the answers together.
- **Meridian is offered to adults only.** The body estimates are made for adults, and apps for
  children have further rules.
- **Android does not copy the app's data to the user's Google backup.** The phone's copy holds money
  and health data, and everything is on the server anyway. Permissions that libraries ask for and the
  app does not use are left out of the build. One stays although nothing uses it:
  `DETECT_SCREEN_CAPTURE`. `expo-screen-capture`, which hides the app in recent apps, looks for
  screenshots from the start, and on Android 14 and later the app crashes as it opens without it.
- **Expo's build service makes the store build,** from `apps/mobile/eas.json`. It counts the build
  numbers. The website's address is a setting there, not in the repository, and a release stops if
  the address is missing or not `https`.
- **The opening screen has the app's own light and dark colours,** through `expo-splash-screen`.
  Without it the app flashed white in dark mode.

## Consequences

- Nothing checks that the policy, the forms and the code agree. It is a step for each release in
  [docs/store](../store/README.md).
- After moving to a new phone, people sign in again, and the reminders and the Money lock must be set
  again.
- Permissions, backups, the opening screen and alarms after a restart differ between Expo Go and a
  real build. A change to any of them, or a new native library, needs a real build to test it.
- The texts are in English only. The policy has not been read by a lawyer.
