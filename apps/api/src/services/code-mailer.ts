import type { Logger } from "pino";
import { buildCodeEmail, type CodeEmailKind } from "../email/code-email-templates.js";
import type { EmailSender } from "../email/email-sender.js";
import { buildNoticeEmail, type NoticeEmail } from "../email/notice-email-templates.js";
import { CODE_TTL_MINUTES } from "./verification-code.service.js";

export interface CodeMailerOptions {
  /** Link the logo from this URL instead of embedding it (needed for Brevo's API). */
  logoUrl?: string | undefined;
}

/** Emails verification codes and account security notices. */
export class CodeMailer {
  constructor(
    private readonly sender: EmailSender,
    private readonly logger: Logger,
    private readonly options: CodeMailerOptions = {},
  ) {}

  /**
   * Sends without making the caller wait, so an endpoint answers in the same time whether or not
   * the account exists. A failure is logged; the user can ask for a new code.
   */
  sendInBackground(kind: CodeEmailKind, to: string, code: string): void {
    const message = buildCodeEmail(kind, {
      to,
      code,
      validForMinutes: CODE_TTL_MINUTES,
      logoUrl: this.options.logoUrl,
    });
    this.sender.send(message).catch((error: unknown) => {
      // The address is personal data, so only the kind of email is logged.
      this.logger.error({ err: error, kind }, "Failed to send code email");
    });
  }

  /** A security notice (password or email changed), sent in the background like codes. */
  sendNoticeInBackground(notice: NoticeEmail, to: string): void {
    const message = buildNoticeEmail(notice, { to, logoUrl: this.options.logoUrl });
    this.sender.send(message).catch((error: unknown) => {
      this.logger.error({ err: error, kind: notice.kind }, "Failed to send notice email");
    });
  }
}
