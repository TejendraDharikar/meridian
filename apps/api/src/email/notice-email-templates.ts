import { BRAND_NAME, buildBrandedEmail, paragraphHtml } from "./email-layout.js";
import type { EmailMessage } from "./email-sender.js";

// Shown in every notice: the way back in if someone else made the change.
const NOT_YOU =
  'If this wasn\'t you, reset your password straight away with "Forgot password" on the Meridian login page.';

/** Security notices after an account change. Sent to the address that had the account. */
export type NoticeEmail = { kind: "passwordChanged" } | { kind: "emailChanged"; newEmail: string };

interface NoticeContent {
  subject: string;
  heading: string;
  lines: string[];
}

function contentFor(notice: NoticeEmail): NoticeContent {
  switch (notice.kind) {
    case "passwordChanged":
      return {
        subject: "Your Meridian password was changed",
        heading: "Your password was changed",
        lines: [
          "The password for your Meridian account was just changed. Other devices were logged out.",
        ],
      };
    case "emailChanged":
      return {
        subject: "Your Meridian email was changed",
        heading: "Your email was changed",
        lines: [
          `Your Meridian account now uses ${notice.newEmail}. This address will no longer get emails from Meridian.`,
        ],
      };
  }
}

interface NoticeEmailInput {
  to: string;
  /** When set, the HTML links the logo from here instead of embedding it. */
  logoUrl?: string | undefined;
}

/** A branded security notice in plain text and HTML, ending with what to do if it wasn't you. */
export function buildNoticeEmail(notice: NoticeEmail, input: NoticeEmailInput): EmailMessage {
  const content = contentFor(notice);
  return buildBrandedEmail({
    to: input.to,
    subject: content.subject,
    preview: content.lines[0] ?? content.heading,
    heading: content.heading,
    bodyHtml: [
      ...content.lines.map((line) => paragraphHtml(line)),
      paragraphHtml(NOT_YOU, { isNote: true }),
    ].join("\n"),
    text: [BRAND_NAME, "", content.heading, "", ...content.lines, "", NOT_YOU].join("\n"),
    logoUrl: input.logoUrl,
  });
}
