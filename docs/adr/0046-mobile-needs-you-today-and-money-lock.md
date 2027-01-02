# ADR 0046: "Needs you today" and a lock for Money in the app

- Status: Accepted
- Date: 2027-01-01
- Builds on: [ADR 0032](0032-mobile-gym-and-insights.md),
  [ADR 0043](0043-mobile-money-views-and-repeats.md) and
  [ADR 0044](0044-mobile-settings-quick-add-and-review.md)

## Context

The website's Today gathers what wants attention from the other screens; the app only asked for the
weight. The mobile plan also left open whether Money should need a fingerprint.

## Decision

- **"Needs you today" follows the website's rules** and replaces the separate weigh-in card. Values
  are logged right there, also offline; the rest opens its screen. It shows at most three values at a
  time, so the card does not grow far past one screen for someone who tracks many things.
- **The lock is off until turned on in Settings.** Most phones are locked already, and being asked
  twice is a nuisance nobody chose. Turning it on or off asks for the fingerprint too.
- **The phone does the checking,** through `expo-local-authentication`, which works in Expo Go. The
  PIN, pattern or password stands in for a fingerprint. A phone without any of them cannot turn the
  lock on.
- **It hides amounts everywhere in the app, not only the Money tab.** While locked, Today names what
  is due or over budget without the amount, the weekly review and Insights leave money out, and the
  transactions file asks first.
- **It locks again after a minute away** and whenever the app starts. The minute allows for copying an
  amount from another app.
- **While unlocked, the app is blank in Android's list of recent apps,** through
  `expo-screen-capture`. Android blocks screenshots of the app with the same switch, so it is used
  only while the lock is on and open. The library's permission to read photos, for noticing
  screenshots, is left out of the build.
- **The setting stays on the phone** and is forgotten on logout, like the other device settings.

## Consequences

- It keeps amounts from someone holding the unlocked phone. It is not encryption: the saved copy of
  the data is as protected as the phone itself.
- Notes can name what money was for, and they still show on Today while it is locked.
- If the phone's screen lock is removed while the lock is on, Money stays locked until a new one is
  set, or until logging out and in, which needs the password.
- The website has no such lock; a browser cannot ask for the phone's screen lock as simply.
