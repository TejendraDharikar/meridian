import { describe, expect, it } from "vitest";
import { BrevoApiEmailSender } from "../../../src/email/brevo-api-email-sender.js";
import { createEmailSender } from "../../../src/email/create-email-sender.js";
import { SmtpEmailSender } from "../../../src/email/smtp-email-sender.js";

const SMTP = {
  SMTP_HOST: "localhost",
  SMTP_PORT: 1025,
  SMTP_SECURE: false,
  SMTP_USER: undefined,
  SMTP_PASSWORD: undefined,
  EMAIL_FROM: "Meridian <no-reply@meridian.local>",
};

describe("createEmailSender", () => {
  it("uses SMTP by default and Brevo's API when asked", () => {
    expect(
      createEmailSender({ ...SMTP, EMAIL_TRANSPORT: "smtp", BREVO_API_KEY: undefined }),
    ).toBeInstanceOf(SmtpEmailSender);
    expect(
      createEmailSender({ ...SMTP, EMAIL_TRANSPORT: "brevo-api", BREVO_API_KEY: "xkeysib-test" }),
    ).toBeInstanceOf(BrevoApiEmailSender);
  });
});
