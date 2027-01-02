# Putting Meridian on Google Play

What is ready, and the steps left, in order. The reasons are in
[ADR 0047](../adr/0047-google-play-material.md). Google's rules were read on 2027-01-02; check them
again if much later.

- [listing.md](listing.md): the name, descriptions and where each image goes
- [data-safety.md](data-safety.md): what to answer in Google's forms
- [images](images): the icon, the feature graphic and eight phone screenshots

## 1. Put the public pages online

- [ ] Choose a contact email that may be public, and set `CONTACT_EMAIL` on Vercel
      ([runbook, step 6](../RUNBOOK.md)).
- [ ] Read the privacy policy. It makes promises in your name: no marketing email, no AI training,
      telling people before their data is used differently, and looking at data only to keep the
      service working or to help someone who asks.
- [ ] Merge, deploy, and open `/privacy` and `/delete-account` in a private window. The policy must
      show the contact email.

## 2. Open the developer account

- [ ] Sign up at [play.google.com/console](https://play.google.com/console) with a Google account
      you will keep. There is a one-time fee, and Google checks your identity.
- [ ] Note which kind you choose. New **personal** accounts must first run a test with at least 12
      people for 14 days in a row
      ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)).

## 3. Make the real build

The settings are in `apps/mobile/eas.json`. Expo's build service makes the signed file the store
needs (an `.aab`) from them.

- [ ] Be sure about the app's ID, `app.meridian.mobile` in `apps/mobile/app.json`. It can never
      change after the first upload.
- [ ] Set the version (`version` in the same file), for example `1.0.0`. Expo counts the build
      numbers by itself.
- [ ] Create an account at [expo.dev](https://expo.dev), then connect this project once:

  ```bash
  npm install --global eas-cli
  cd apps/mobile
  eas login
  eas init
  eas env:set --name EXPO_PUBLIC_WEB_URL --value https://<your domain> --environment production --visibility plaintext
  ```

  `eas init` needs the project's ID in the app's settings and says what to add, because they are
  partly in `app.config.ts`. Commit that line.

- [ ] Build:

  ```bash
  eas build --platform android --profile preview      # an .apk to try on a phone
  eas build --platform android --profile production   # the .aab for the store
  ```

- [ ] Let Expo create the signing key the first time, and Google manage the final one (Play App
      Signing).

The website's address is baked into the build. A release refuses any address that is not `https`, so
the one in `apps/mobile/.env`, for your own network, cannot end up in the store.

## 4. Test that build on a real phone

On 2027-01-02 a release build passed all of this on the emulator, against a temporary server: signing
in, every tab, offline changes, reminders with the app closed and after a restart, the rest timer on a
locked screen, the Money lock, CSV files, the privacy link, updating, and deleting the account. That
build was made on a computer, for the emulator only. Still to do with the one Expo makes:

- [ ] Signing in, and every tab, against the live website.
- [ ] The Money lock with a real fingerprint.
- [ ] A reminder and the rest timer. Some phone makers stop apps in the background to save power.
- [ ] The privacy link in Settings and on the sign-up screen.
- [ ] The permission list in Play Console (App bundle explorer): no photos, storage, "display over
      other apps" or advertising ID. "Detect screen capture" belongs there (ADR 0047).

## 5. Fill in Play Console

- [ ] Create the app: English, app, free.
- [ ] Paste the texts and upload the images from [listing.md](listing.md).
- [ ] Answer the forms from [data-safety.md](data-safety.md), with a login for the reviewers.
- [ ] Choose the countries.

## 6. Test, then release

- [ ] Upload to **Internal testing** first and install it from there yourself.
- [ ] Start a **Closed test**, invite at least 12 people (a few more, in case some leave) and keep
      them opted in for 14 days in a row. Write down what they say: Google asks about it.
- [ ] Apply for production access. Google says the answer usually takes up to 7 days.
- [ ] Release to a small share of people first, then to everyone.

## With every later update

- [ ] The listing, the forms and the privacy policy still match what the app does.
- [ ] The reviewers' login still works.
- [ ] The app still targets the Android version Google asks for (36 now; it usually rises every
      August).
