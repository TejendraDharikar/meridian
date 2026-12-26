# ADR 0027: How the mobile app is built and tested

- Status: Accepted
- Date: 2026-12-12
- Builds on: [ADR 0026](0026-mobile-app-sign-in.md)

## Context

Phase 2 of the [mobile plan](../MOBILE_APP_PLAN.md) starts the native app, Android first. ADR 0026
settled how it signs in. This records how the app itself is set up, so later steps follow one
shape.

## Decision

- **Expo SDK 58 with Expo Router**, in `apps/mobile`, in the same pnpm workspace. Metro bundles
  with pnpm's normal (isolated) install; no repo-wide `node-linker` change was needed.
- **Expo Go first.** Everything the app uses (secure storage, the router) works in Expo Go, so no
  Android build is needed yet. A development build comes with the first native feature Expo Go
  lacks, such as widgets or push.
- **The app talks only to the website's `/v1` proxy** (ADR 0026), set by one validated variable,
  `EXPO_PUBLIC_WEB_URL`. Expo copies `EXPO_PUBLIC_*` values into the bundle, so it must never hold a
  secret.
- **Session:** kept with `expo-secure-store` and in memory (`src/lib/session.ts`). The API client
  (`src/lib/api-client.ts`) refreshes once on a 401, shares one refresh between calls, and signs out
  only when the server refuses the refresh token. A dropped connection, a 429 or a 5xx keep the
  session.
- **Requests give up after 20 seconds** and count as a network failure. A network that drops
  packets silently (seen with the emulator) otherwise leaves a spinner running for good.
- **Screens switch on the session**, with Expo Router's `Stack.Protected`, not with navigation
  calls.
- **Tests use Jest with `jest-expo` and React Native Testing Library,** not Vitest: React Native's
  code and Expo's native module mocks are built for Jest. Layout matches the other apps:
  `apps/mobile/tests/{unit,component,support}`. The network is a fake `fetch`, and secure storage a
  `Map`.
- **Shared code is copied until a third use** (CLAUDE.md). The problem helpers, the `RateLimit`
  parser, the date helpers and the login checks are copies of the website's, each marked as such.
- **Sign-up and reset tickets stay in memory only.** The ticket from the code step lives in a
  React context around each flow, never in secure storage: it is short-lived and only good for one
  step. Closing the app in between means asking for a new code. The email moves between steps as a
  route parameter.
- **Typed routes are off.** Expo writes their types into `.expo/` on the developer's machine only,
  so CI would type-check different code. Links take Expo Router's plain `Href`, and route paths are
  named constants (`AUTH_ROUTES`).
- **The Android package id is `app.meridian.mobile`** for now. It cannot change once the app is on
  Play, so confirm it before the first store upload.

## Consequences

- `pnpm lint`, `pnpm typecheck` and `pnpm test` cover the app in CI through turbo. Bundling is not
  checked in CI yet; `pnpm --filter @meridian/mobile exec expo export --platform android` does it by
  hand.
- Expo SDK upgrades pin React and React Native versions that can differ from the website's. The two
  apps keep their own `react` versions.
- Vercel's install now downloads the app's packages too, because it installs the whole workspace.
  It runs none of their install scripts (`allowBuilds`).
- The first Maestro flows come with the first screen that changes data.
