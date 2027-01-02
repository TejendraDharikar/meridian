import { DELETE_ACCOUNT_PATH } from "../routes";
import { ContactLink, LegalLink, LegalList, LegalPage, LegalSection } from "./legal-page";

/** Change it together with the text below. */
const LAST_UPDATED = "2 January 2027";

const WHAT_YOU_ENTER = [
  "Account: your email address, the name you choose, your password, time zone and currency.",
  "Days: activities, routines, plans and projects, with their dates and notes.",
  "Money: the income, expenses, repeating payments and budgets you type in. Meridian does not connect to your bank and never asks for card or account numbers.",
  "Health and fitness: workouts, and any values you choose to log, such as weight, body measurements, sleep, water or mood. Height, date of birth, sex, activity level and goal weight are optional.",
] as const;

const COMPANIES = [
  "Vercel runs the website and passes the app's requests on.",
  "Render runs the server.",
  "Neon stores the database.",
  "Brevo delivers the emails with codes and security notices, so it receives your email address.",
  "GitHub stores the encrypted backups. It cannot read them.",
] as const;

const PROTECTIONS = [
  "Everything sent between your device and Meridian is encrypted (HTTPS).",
  "Your password is stored only as a hash, which cannot be turned back into the password.",
  "Backups are encrypted with a key that is kept offline.",
  "On Android you can also lock Money with your fingerprint or screen lock.",
] as const;

/**
 * What Meridian stores and why. It describes what the code and the hosting do (ADR 0012), so a
 * change to either that touches personal data must change this text and docs/store/data-safety.md.
 */
export function PrivacyPolicy({ contactEmail }: Readonly<{ contactEmail?: string }>) {
  return (
    <LegalPage title="Privacy policy">
      <p>
        This policy covers Meridian, the personal life tracker, on the web and as an Android app.
        Last updated on {LAST_UPDATED}.
      </p>
      <p>
        In short: Meridian stores what you type so that it can show it back to you. It has no ads
        and no tracking, and your data is never sold.
      </p>

      <LegalSection id="what" title="What Meridian stores">
        <p>What you enter yourself:</p>
        <LegalList items={WHAT_YOU_ENTER} />
        <p>
          What is recorded by itself: for each request, the server logs note the time, the address
          of the page or data asked for, your IP address and the kind of browser or device. While
          you sign up or reset your password, that address can contain your email. The logs are used
          to keep the service running and safe, for example to slow down password guessing.
        </p>
      </LegalSection>

      <LegalSection id="why" title="What it is used for">
        <p>
          Only to run Meridian: to show your data on your devices, work out your totals, charts and
          estimates, sign you in, and email you codes and security notices. Meridian sends no
          marketing email, uses no analytics and does not use your data to train AI.
        </p>
      </LegalSection>

      <LegalSection id="who" title="Who else handles it">
        <p>
          Your data is not sold or given to anyone for their own use. These companies handle it on
          Meridian’s behalf:
        </p>
        <LegalList items={COMPANIES} />
        <p>
          The website, server and database run in Singapore. Brevo and GitHub may process data in
          other countries. Data may also be handed over where the law requires it.
        </p>
      </LegalSection>

      <LegalSection id="device" title="What stays on your device">
        <p>
          Your browser or phone keeps a copy of what you last opened, so Meridian works without a
          connection. It is deleted when you log out, or the next time you open Meridian after 7
          days without use. The website uses cookies only to keep you signed in. On Android,
          reminders and the Money lock are set on the phone itself; your fingerprint is checked by
          Android and never reaches Meridian.
        </p>
      </LegalSection>

      <LegalSection id="safety" title="How it is protected">
        <LegalList items={PROTECTIONS} />
        <p>
          Your data is not end-to-end encrypted: the developer who runs Meridian can technically
          reach the database, and does so only to keep the service working or to help you when you
          ask.
        </p>
      </LegalSection>

      <LegalSection id="deleting" title="How long it is kept, and deleting it">
        <p>
          Your data is kept until you delete it. You can change or delete what you entered at any
          time. A deleted transaction disappears from Meridian at once, and is erased from the
          database together with your account.
        </p>
        <p>
          You can <LegalLink href={DELETE_ACCOUNT_PATH}>delete your account</LegalLink> in the app
          or on the website. That erases everything in it from the database straight away. Encrypted
          backups made before then still hold it, and are deleted after 90 days at most. Server logs
          are deleted by the hosting companies on their own schedule.
        </p>
      </LegalSection>

      <LegalSection id="choices" title="Your choices">
        <p>
          In Settings you can correct your details and download your data as CSV files, which open
          in any spreadsheet app.
        </p>
      </LegalSection>

      <LegalSection id="health" title="Health information">
        <p>
          Meridian is not a medical device and does not diagnose, treat, cure, or prevent any
          medical condition. Ask a healthcare professional for medical advice.
        </p>
      </LegalSection>

      <LegalSection id="children" title="Children">
        <p>Meridian is made for adults and is not meant for children.</p>
      </LegalSection>

      <LegalSection id="changes" title="Changes to this policy">
        <p>
          When this policy changes, the new text and its date appear on this page. If a change
          affects how your data is used, you are told by email or in Meridian before it happens.
        </p>
      </LegalSection>

      {contactEmail ? (
        <LegalSection id="contact" title="Contact">
          <p>
            For any question about your privacy, or to ask for your data or its deletion, write to
            the developer of Meridian at <ContactLink email={contactEmail} />.
          </p>
        </LegalSection>
      ) : null}
    </LegalPage>
  );
}
