import { createTransport, type Transporter } from "nodemailer";
import type { EmailMessage, EmailSender } from "./email-sender.js";

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user?: string | undefined;
  password?: string | undefined;
  from: string;
}

/** Sends email through any SMTP server: Mailpit locally, a provider's SMTP in production. */
export class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;

  constructor(private readonly config: SmtpConfig) {
    this.transporter = createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      ...(config.user && config.password
        ? { auth: { user: config.user, pass: config.password } }
        : {}),
    });
  }

  async send({ inlineImages = [], ...message }: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.config.from,
      ...message,
      attachments: inlineImages.map((image) => ({ ...image, contentDisposition: "inline" })),
    });
  }
}
