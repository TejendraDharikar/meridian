import { FORGOT_PASSWORD_PATH, LOGIN_PATH } from "@/features/auth/routes";
import { PRIVACY_PATH } from "../routes";
import { ContactLink, LegalLink, LegalList, LegalPage, LegalSection } from "./legal-page";

const ERASED = [
  "your name, email address, password and settings",
  "every activity, routine, plan and project",
  "every transaction, repeating payment and budget",
  "every workout, metric, logged value and body detail",
  "your sign-in on every device",
] as const;

/** How to delete an account without the app, which Google Play asks for (ADR 0047). */
export function DeleteAccountHelp({ contactEmail }: Readonly<{ contactEmail?: string }>) {
  return (
    <LegalPage title="Delete your Meridian account">
      <LegalSection id="steps" title="On this website">
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          <li>
            <LegalLink href={LOGIN_PATH}>Log in</LegalLink>. If you forgot your password,{" "}
            <LegalLink href={FORGOT_PASSWORD_PATH}>choose a new one</LegalLink> first.
          </li>
          <li>Open Settings. To keep a copy, download your data there first.</li>
          <li>
            Under <strong>Danger zone</strong>, press <strong>Delete account</strong> and confirm
            with your password.
          </li>
        </ol>
        <p>
          In the Android app, it is under <strong>More</strong>, <strong>Settings</strong>,{" "}
          <strong>Delete account</strong>.
        </p>
        {contactEmail ? (
          <p>
            If you cannot log in, write to <ContactLink email={contactEmail} /> from the email
            address of your account and ask for it to be deleted.
          </p>
        ) : null}
      </LegalSection>

      <LegalSection id="erased" title="What is deleted">
        <p>Straight away, and for good:</p>
        <LegalList items={ERASED} />
      </LegalSection>

      <LegalSection id="kept" title="What is kept for a while">
        <p>
          Encrypted backups made before you deleted your account still hold your data. They are
          deleted after 90 days at most. Server logs, which hold technical details such as IP
          addresses, are deleted by the hosting companies on their own schedule.
        </p>
        <p>
          More in the <LegalLink href={PRIVACY_PATH}>privacy policy</LegalLink>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
