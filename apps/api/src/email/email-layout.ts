import { BRAND_MARK_PNG } from "./brand-mark-png.js";
import type { EmailMessage, InlineImage } from "./email-sender.js";

export const BRAND_NAME = "Meridian";
const LOGO_CID = "meridian-logo";
const LOGO_DISPLAY_PX = 40;

/** The app's palette, written out because email clients ignore CSS variables. */
export const COLOURS = {
  page: "#EDF1F4",
  card: "#FFFFFF",
  ink: "#0D1B2A",
  muted: "#4A5562",
  accent: "#0E7C86",
  codeBox: "#EDF1F4",
  rule: "#DCE3E9",
} as const;

/** Bricolage Grotesque is not available in inboxes, so headings fall back to system fonts. */
export const FONT_STACK = "'Segoe UI', Helvetica, Arial, sans-serif";

const LOGO: InlineImage = {
  cid: LOGO_CID,
  filename: "meridian.png",
  contentType: "image/png",
  content: BRAND_MARK_PNG,
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export interface BrandedEmail {
  to: string;
  subject: string;
  /** The hidden preview line inbox lists show after the subject. */
  preview: string;
  heading: string;
  /** HTML for the card under the heading; escape every value put into it. */
  bodyHtml: string;
  text: string;
  /** When set, the HTML links the logo from here instead of embedding it. */
  logoUrl?: string | undefined;
}

/**
 * Wraps content in the branded layout. Table layout and inline styles, because Gmail and Outlook
 * drop most CSS. The colour-scheme meta asks clients that auto-darken emails to leave this one
 * light, so the colours stay as designed.
 */
export function buildBrandedEmail(email: BrandedEmail): EmailMessage {
  const text = (value: string) => escapeHtml(value);
  const logoSrc = email.logoUrl ? escapeHtml(email.logoUrl) : `cid:${LOGO_CID}`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${text(email.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOURS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${text(email.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOURS.page};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="padding:0 4px 20px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="padding-right:10px;"><img src="${logoSrc}" width="${String(LOGO_DISPLAY_PX)}" height="${String(LOGO_DISPLAY_PX)}" alt="" style="display:block;border:0;"></td>
<td style="font-family:${FONT_STACK};font-size:22px;font-weight:700;color:${COLOURS.ink};letter-spacing:-0.3px;">${BRAND_NAME}</td>
</tr></table>
</td></tr>
<tr><td style="background:${COLOURS.card};border-radius:16px;border-top:4px solid ${COLOURS.accent};padding:32px 28px;font-family:${FONT_STACK};color:${COLOURS.ink};">
<h1 style="margin:0 0 8px;font-size:22px;line-height:1.3;font-weight:700;">${text(email.heading)}</h1>
${email.bodyHtml}
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${FONT_STACK};font-size:13px;line-height:1.5;color:${COLOURS.muted};text-align:center;">${BRAND_NAME} · Your days, money, plans and projects in one place</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return {
    to: email.to,
    subject: email.subject,
    text: email.text,
    html,
    ...(email.logoUrl ? {} : { inlineImages: [LOGO] }),
  };
}

/** A paragraph in muted body text, or the small print under a rule. */
export function paragraphHtml(value: string, { isNote = false } = {}): string {
  return isNote
    ? `<p style="margin:0;padding-top:20px;border-top:1px solid ${COLOURS.rule};font-size:14px;line-height:1.5;color:${COLOURS.muted};">${escapeHtml(value)}</p>`
    : `<p style="margin:0 0 20px;font-size:16px;line-height:1.5;color:${COLOURS.muted};">${escapeHtml(value)}</p>`;
}
