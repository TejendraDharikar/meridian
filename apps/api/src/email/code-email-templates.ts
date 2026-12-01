import {
  BRAND_NAME,
  buildBrandedEmail,
  COLOURS,
  escapeHtml,
  paragraphHtml,
} from "./email-layout.js";
import type { EmailMessage } from "./email-sender.js";

/** The words of one kind of code email. Change wording here; the layout is shared. */
interface CodeEmailContent {
  subject: string;
  heading: string;
  intro: string;
  ignoreNote: string;
}

const CONTENT = {
  emailVerification: {
    subject: "Confirm your email for Meridian",
    heading: "Confirm your email",
    intro: "Here's your code to finish setting up Meridian:",
    ignoreNote: "Didn't sign up? You can safely ignore this email.",
  },
  passwordReset: {
    subject: "Reset your Meridian password",
    heading: "Reset your password",
    intro: "Here's your code to choose a new password:",
    ignoreNote: "Didn't ask for this? You can ignore this email. Your password hasn't changed.",
  },
  emailChange: {
    subject: "Confirm your new email for Meridian",
    heading: "Confirm your new email",
    intro: "Here's your code to start using this address for Meridian:",
    ignoreNote: "Didn't ask for this? You can ignore this email. Nothing will change.",
  },
} satisfies Record<string, CodeEmailContent>;

export type CodeEmailKind = keyof typeof CONTENT;

interface CodeEmailInput {
  to: string;
  code: string;
  validForMinutes: number;
  /** When set, the HTML links the logo from here instead of embedding it. */
  logoUrl?: string | undefined;
}

const CODE_FONT_STACK = "'SFMono-Regular', Menlo, Consolas, 'Courier New', monospace";

function expiryLine(validForMinutes: number): string {
  return `It expires in ${String(validForMinutes)} minutes.`;
}

/** Plain text for clients that do not show HTML; the code is its first 6-digit number. */
function buildText(content: CodeEmailContent, input: CodeEmailInput): string {
  return [
    BRAND_NAME,
    "",
    content.heading,
    "",
    content.intro,
    "",
    input.code,
    "",
    expiryLine(input.validForMinutes),
    "",
    content.ignoreNote,
  ].join("\n");
}

function buildBodyHtml(content: CodeEmailContent, input: CodeEmailInput): string {
  return [
    paragraphHtml(content.intro),
    `<div style="margin:0 0 20px;padding:16px;background:${COLOURS.codeBox};border-radius:12px;text-align:center;font-family:${CODE_FONT_STACK};font-size:32px;font-weight:700;letter-spacing:8px;color:${COLOURS.ink};">${escapeHtml(input.code)}</div>`,
    `<p style="margin:0 0 24px;font-size:15px;line-height:1.5;">${escapeHtml(expiryLine(input.validForMinutes))}</p>`,
    paragraphHtml(content.ignoreNote, { isNote: true }),
  ].join("\n");
}

/**
 * A branded email carrying a 6-digit code, in plain text and HTML. The logo is embedded, or linked
 * when `logoUrl` is given.
 */
export function buildCodeEmail(kind: CodeEmailKind, input: CodeEmailInput): EmailMessage {
  const content = CONTENT[kind];
  return buildBrandedEmail({
    to: input.to,
    subject: content.subject,
    preview: `${content.heading}. ${expiryLine(input.validForMinutes)}`,
    heading: content.heading,
    bodyHtml: buildBodyHtml(content, input),
    text: buildText(content, input),
    logoUrl: input.logoUrl,
  });
}
