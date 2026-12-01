/** An image shown inside the HTML body, referenced there as `src="cid:<cid>"`. */
export interface InlineImage {
  cid: string;
  filename: string;
  contentType: string;
  content: Buffer;
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  inlineImages?: readonly InlineImage[];
}

/** Sends one email. Implemented over SMTP in the app and by an in-memory fake in tests. */
export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
