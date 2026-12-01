import { expect, type APIRequestContext } from "@playwright/test";

// Mailpit (docker-compose.yml) catches every email the e2e API sends.
const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://localhost:8025";
const CODE_PATTERN = /\b(\d{6})\b/;
const EMAIL_TIMEOUT_MS = 15_000;

interface MailpitSearchResult {
  messages: { ID: string; Subject: string }[];
}

interface MailpitMessage {
  Text: string;
}

async function searchMessagesTo(request: APIRequestContext, email: string) {
  const response = await request.get(`${MAILPIT_URL}/api/v1/search`, {
    params: { query: `to:"${email}"` },
  });
  expect(response.ok()).toBe(true);
  return ((await response.json()) as MailpitSearchResult).messages;
}

/**
 * Waits for email number `messageNumber` (1 = first) sent to `email` and returns its 6-digit code.
 * Mailpit lists newest first.
 */
export async function readEmailedCode(
  request: APIRequestContext,
  email: string,
  messageNumber = 1,
): Promise<string> {
  let messageId = "";
  await expect
    .poll(
      async () => {
        const messages = await searchMessagesTo(request, email);
        messageId = messages.length >= messageNumber ? (messages[0]?.ID ?? "") : "";
        return messageId;
      },
      { timeout: EMAIL_TIMEOUT_MS, message: `waiting for email ${messageNumber} to ${email}` },
    )
    .not.toBe("");

  const response = await request.get(`${MAILPIT_URL}/api/v1/message/${messageId}`);
  const code = CODE_PATTERN.exec(((await response.json()) as MailpitMessage).Text)?.[1];
  if (!code) throw new Error(`No 6-digit code in the email to ${email}`);
  return code;
}
