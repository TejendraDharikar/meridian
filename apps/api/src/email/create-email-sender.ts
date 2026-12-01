import type { Env } from "../config/env.js";
import { BrevoApiEmailSender } from "./brevo-api-email-sender.js";
import type { EmailSender } from "./email-sender.js";
import { SmtpEmailSender } from "./smtp-email-sender.js";

type EmailEnv = Pick<
  Env,
  | "EMAIL_TRANSPORT"
  | "EMAIL_FROM"
  | "BREVO_API_KEY"
  | "SMTP_HOST"
  | "SMTP_PORT"
  | "SMTP_SECURE"
  | "SMTP_USER"
  | "SMTP_PASSWORD"
>;

/** Picks the email transport from validated config. */
export function createEmailSender(env: EmailEnv): EmailSender {
  if (env.EMAIL_TRANSPORT === "brevo-api") {
    // parseEnv guarantees the key for this transport; the check only narrows the type.
    if (!env.BREVO_API_KEY) throw new Error("BREVO_API_KEY is missing");
    return new BrevoApiEmailSender({ apiKey: env.BREVO_API_KEY, from: env.EMAIL_FROM });
  }
  return new SmtpEmailSender({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.EMAIL_FROM,
  });
}
