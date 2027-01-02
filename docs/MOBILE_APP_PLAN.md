# Mobile app plan

How Meridian reaches phones. The installable web app is being built, with offline use added in
steps ([ADR 0025](adr/0025-installable-offline-web-app.md)). The native app has started, Android
first: how it signs in is decided in [ADR 0026](adr/0026-mobile-app-sign-in.md).

Store fees and rules were written down on 2026-11-29. Check them before starting.

## Recommendation: installable web app first, native app second

| Option                                         | Effort | Verdict                                                                                                                                                                             |
| ---------------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Installable web app (PWA)**               | Weeks  | **In progress** (ADR 0025). An icon on the home screen covers most of what people want, and offline logging comes to it in steps, without a new sign-in design.                     |
| **2. Native app with Expo (React Native)**     | Months | **Do second**, once push reminders, home-screen widgets or biometric unlock are worth paying for. It's TypeScript and React, like the web app, and it can share the contract types. |
| Wrap the website in a native shell (Capacitor) | Weeks  | Skip. It looks like an app but behaves like a website, and still needs the store work of option 2.                                                                                  |
| Fully native (Swift and Kotlin)                | Most   | Skip. Two new languages and two codebases for one person to maintain.                                                                                                               |

## Phase 1: Installable web app that works offline

The steps and their decisions are in [ADR 0025](adr/0025-installable-offline-web-app.md).

1. **Done:** the app installs, with its own icon, opens full screen on Today, and shows an offline
   screen instead of a browser error. Data is still online-only.
2. **Done:** offline reads. The last loaded data shows without a connection, kept for 7 days without
   use and removed on logout.
3. **Done:** device-made IDs on creating activities and transactions, so a retried save is saved
   once. Other create endpoints get them when needed.
4. **Done:** offline writes for Today and Money. Changes made on the phone wait there and are sent
   in order when online. Edits and deletes made offline use "last write wins"; a note when the
   server's copy was newer waits until it is needed.

Not yet done: a one-time "Add to Home Screen" hint for phone users after they've logged a few
entries. It waits until someone other than the owner uses the app.

## Phase 2: Native app with Expo

What justifies a native app, in order of value:

1. **Push reminders:** "You haven't logged today", "Plan due tomorrow". These are a premium feature
   in [PRICING_PLAN.md](PRICING_PLAN.md).
2. **Quick add from anywhere:** a home-screen widget or share target ("spent 450 on momo") that goes
   straight to AI quick add, from [AI_ROADMAP.md](AI_ROADMAP.md).
3. **Biometric unlock** (fingerprint or face) for the money screen.

Offline logging was on this list; the web app now covers it (Phase 1). A native app would reuse its
client-made IDs and sync rules.

### Where it lives

- A new workspace, `apps/mobile`, in the same monorepo, built with Expo and Expo Router.
- It uses the generated types from `packages/contract`, so a contract change breaks the mobile build
  just as it breaks the web build. Contract first still applies.
- Shared code that is truly platform-neutral (zod form schemas, money formatting, dates) moves to a
  `packages/shared` workspace, but only when it's needed a third time, as the DRY rule says.
- UI components are not shared. Web and native components differ too much to share well.

### The big decision: how the app signs in

Today's design is built for a browser, and a native app cannot use it as is:

- Sessions live in **httpOnly cookies** (ADR 0003).
- The API **refuses calls that don't come through the website**, using a secret that only the
  website's server holds (ADR 0012). A secret built into an app can be extracted, so the app cannot
  carry it.

Settled in [ADR 0026](adr/0026-mobile-app-sign-in.md): option A, with the sign-in limit counted per
account as well as per IP. The options were:

| Option                                                                                 | Notes                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Mobile calls the website's `/v1` proxy, with tokens instead of cookies (likely)** | The website's server adds the origin secret, as it does for the browser. Login and refresh return tokens in the response body for the app, stored in the phone's secure storage (Keychain or Keystore). The API accepts `Authorization: Bearer` alongside the cookie. |
| B. A separate public API entrance for the app                                          | Needs another way to stop abuse, such as app attestation (App Attest, Play Integrity). More moving parts.                                                                                                                                                             |

Either way:

- The refresh token stays single-use and rotating, as it is today.
- Logout and password reset revoke mobile sessions too. This already happens, because revocation
  works per token.
- **Rate limits per IP need a second look:** many phones on one mobile network share a single IP
  address, so the sign-in limit could block unrelated people. Consider limiting per account as well
  as per IP.

### Push notifications

Not needed so far: the first reminders are set on the phone
([ADR 0034](adr/0034-reminders-set-on-the-phone.md)). For anything only the server knows, the plan is:

- Expo's push service, which forwards to Apple and Google.
- A `PushDevice` table (user, token, platform, last seen) and a scheduled job that sends reminders.
  The reminders run on the API's schedule, like the nightly backup.
- Every reminder type can be switched off in settings, and the Kathmandu time zone default applies.

### Payments inside the app

Store rules usually require Apple's and Google's own billing for subscriptions bought inside the app,
with a 15–30% fee. Plan for that in [PRICING_PLAN.md](PRICING_PLAN.md), or let people subscribe on
the website, where the stores allow it. Check the current rules for Nepal first.

### Testing and release

- Unit and component tests with the same tools as the web app where possible.
- One end-to-end flow per main screen (as CLAUDE.md asks for the web), with Maestro, against the
  same throwaway API and Mailpit setup the Playwright tests use.
- Builds and store uploads with Expo's build service (EAS), started by hand like the production
  deploy.
- Store accounts: Apple Developer Program (yearly fee) and Google Play Console (one-time fee).
- Release to a small test group first (TestFlight, Play internal testing).

### Progress

1. **Done:** the app skeleton ([ADR 0027](adr/0027-mobile-app-structure.md)): Expo with Expo Router,
   login, a read-only Today and logout, with the session in secure storage.
2. **Done:** sign-up and password reset, three steps each like the website: email, a 6-digit code,
   then a password that signs in.
3. **Done:** adding and ticking activities on Today. A tick shows at once and goes back if the save
   fails; a new activity carries an ID made on the phone, so a retry cannot add it twice.
4. **Done:** Money, behind Today and Money tabs. It shows this month's totals per currency and its
   transactions by day, with more loaded on scroll. Adding one (expense or income, amount, optional
   category and note) shows at once with a phone-made ID; a long press deletes one after a confirm,
   and it comes back if the delete fails. Other months, editing, budgets and recurring are left for
   later.
5. **Done:** offline on the phone ([ADR 0028](adr/0028-mobile-offline-changes.md)). The last
   loaded Today and Money open without a connection. Adding and ticking activities, and adding and
   deleting transactions, wait on the phone, survive closing the app, and are sent in order once
   it is back online. Both screens say how many changes are waiting, and show any the server
   refused.
6. **Done:** daily-use gaps. Today steps through days and Money through months, each with a way
   back. A long press on an activity or a transaction offers Edit and Delete (screen readers get
   both as actions); Edit opens the add form filled in, and Delete asks first. All of it waits on
   the phone while offline. Changing an entry's date, moving unfinished activities, budgets, trends
   and recurring transactions are left for later.
7. **Done:** Gym and Insights ([ADR 0032](adr/0032-mobile-gym-and-insights.md)), as on the website.
   Gym logs sets with a rest timer, records, templates and progress charts; a workout in progress
   survives closing the app, and one finished offline waits on the phone. Insights charts a week,
   month or year. Rest alerts with the screen locked are left for later.
8. **Done:** Metrics (also ADR 0032). A card per metric logs today or an earlier day, with its goal,
   streak and a 30-day chart; metrics are added from a library or made by hand. Logged values wait on
   the phone while offline.
9. **Done:** Plans and Projects ([ADR 0033](adr/0033-mobile-plans-projects-and-more-tab.md)), opened
   with Insights from a new More tab, where Log out is now too. Plans sit on a timeline and can be
   filtered by status; projects move between Pending, Ongoing and Done with buttons. Both can be read
   offline, but changing them needs a connection.
10. **Done:** Reminders ([ADR 0034](adr/0034-reminders-set-on-the-phone.md)), set on the phone and
    turned on under More: a daily one when nothing was logged, plans that start or end, and the end
    of a rest with the screen locked.
11. **Done:** Body ([ADR 0040](adr/0040-body-numbers-from-metrics.md)), a fourth view in Gym as on the
    website: weight and measurements with their trends, a few personal details, and the numbers that
    follow from them. Today asks for the weight once a week. Logging works offline; changing the
    details needs a connection.
12. **Done:** usual sets, reps and time per exercise
    ([ADR 0041](adr/0041-exercises-carry-a-usual-plan.md)), and rings and weekly bars in Money, Gym
    and Projects ([ADR 0042](adr/0042-rings-for-shares-bars-for-amounts.md)), as on the website.
13. **Done:** budgets, repeating payments and trends in Money, one view at a time, and routines in
    Today ([ADR 0043](adr/0043-mobile-money-views-and-repeats.md)), as on the website. Repeating
    payments and routines fill in by themselves when the app is open and online. All of it can be
    read offline, but changing it needs a connection.
14. **Done:** Settings (name, email, password, currency, categories and deleting the account),
    yesterday's unfinished activities, quick add for money and the weekly review
    ([ADR 0044](adr/0044-mobile-settings-quick-add-and-review.md)), as on the website.
15. **Done:** the date of a saved activity or transaction can be changed, also offline, and Settings
    saves or shares your data as CSV files
    ([ADR 0045](adr/0045-mobile-data-files-and-moving-entries.md)).
16. **Done:** categories for activities, adding activities from just their titles, a "Needs you today"
    card (values to log, plans ending soon, repeating payments due and budgets gone over), and a
    lock for Money with the fingerprint or screen lock
    ([ADR 0046](adr/0046-mobile-needs-you-today-and-money-lock.md)).
17. **Done:** the Google Play material: public privacy and account deletion pages, store texts, form
    answers and images ([ADR 0047](adr/0047-google-play-material.md)).
18. **Done:** the settings for store builds, and a release build tested on the emulator (ADR 0047).
19. Next: the developer and Expo accounts, the store build and the test group, step by step in
    [docs/store](store/README.md).

## Before starting Phase 2

- [ ] Phase 1 is live, and users are asking for reminders, widgets or biometric unlock.
- [x] Write the ADR for mobile sign-in (option A or B above) and get it approved: ADR 0026.
- [x] Client-made IDs on the create endpoints (Phase 1, step 3) are in place.
- [x] Offline writes for Today and Money (Phase 1, step 4) are in place.
- [ ] Create the Apple and Google developer accounts.
- [x] Prepare the Google Play listing: screenshots, a privacy policy and the data-safety answers
      (ADR 0047). Apple's comes with the iPhone app.

## Decided

- Android first, iPhone later (decided 2026-12-12). Android is the larger market in Nepal.
- Locking Money is off until turned on in Settings (ADR 0046, 2027-01-01).

## Open questions

- How long should offline entries be kept on the phone if they cannot be sent?
