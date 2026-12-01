import type { EmailMessage, EmailSender } from "../../../src/email/email-sender.js";

const CODE_PATTERN = /\b(\d{6})\b/;

/** Keeps every email in memory so tests can read the codes that were "sent". */
export class RecordingEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];
  shouldFail = false;

  send(message: EmailMessage): Promise<void> {
    if (this.shouldFail) return Promise.reject(new Error("SMTP unavailable"));
    this.sent.push(message);
    return Promise.resolve();
  }

  /** The 6-digit code from the newest email to this address. Fails the test if there is none. */
  latestCodeFor(email: string): string {
    const message = this.sent.filter((sent) => sent.to === email).at(-1);
    const code = message?.text.match(CODE_PATTERN)?.[1];
    if (!code) throw new Error(`No code was emailed to ${email}`);
    return code;
  }

  countSentTo(email: string): number {
    return this.sent.filter((sent) => sent.to === email).length;
  }
}
