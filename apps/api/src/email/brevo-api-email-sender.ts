import type { EmailMessage, EmailSender } from "./email-sender.js";
import { type Mailbox, parseMailbox } from "./mailbox.js";

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
/** Long enough for a slow API, short enough that a hung request does not pile up. */
const REQUEST_TIMEOUT_MS = 10_000;

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

export interface BrevoApiConfig {
  apiKey: string;
  /** `Name <address>`, the same format as for SMTP. */
  from: string;
  /** Lets tests supply a fake. Defaults to the global fetch. */
  fetch?: Fetch;
}

/** The error code from Brevo's JSON error body, never the message, which can echo addresses. */
async function readErrorCode(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "code" in body) return String(body.code);
  } catch {
    // Not JSON; the status code is enough.
  }
  return "unknown";
}

/**
 * Sends through Brevo's transactional email API over HTTPS (port 443). Used where outgoing SMTP is
 * blocked, such as Render's free plan.
 */
export class BrevoApiEmailSender implements EmailSender {
  private readonly sender: Mailbox;
  private readonly fetch: Fetch;

  constructor(private readonly config: BrevoApiConfig) {
    this.sender = parseMailbox(config.from);
    this.fetch = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  async send(message: EmailMessage): Promise<void> {
    if (message.inlineImages?.length) {
      // Brevo has no embedded images; EMAIL_LOGO_URL makes templates link the logo instead.
      throw new Error("Brevo cannot send embedded images; set EMAIL_LOGO_URL");
    }
    const response = await this.fetch(BREVO_SEND_URL, {
      method: "POST",
      headers: {
        "api-key": this.config.apiKey,
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        sender: this.sender,
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(
        `Brevo rejected the email: HTTP ${String(response.status)}, code ${await readErrorCode(response)}`,
      );
    }
  }
}
