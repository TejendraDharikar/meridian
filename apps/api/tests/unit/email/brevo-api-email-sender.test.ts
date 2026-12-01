import { describe, expect, it, vi } from "vitest";
import { BrevoApiEmailSender } from "../../../src/email/brevo-api-email-sender.js";
import type { EmailMessage } from "../../../src/email/email-sender.js";

const MESSAGE: EmailMessage = {
  to: "asha@example.com",
  subject: "Confirm your email for Meridian",
  text: "042917",
  html: "<p>042917</p>",
};

function senderWith(response: Response) {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(response),
  );
  const sender = new BrevoApiEmailSender({
    apiKey: "xkeysib-test",
    from: "Meridian <no-reply@meridian.app>",
    fetch,
  });
  return { sender, fetch };
}

describe("BrevoApiEmailSender", () => {
  it("posts the email to Brevo's API with the key, sender and both bodies", async () => {
    const { sender, fetch } = senderWith(
      new Response(JSON.stringify({ messageId: "1" }), { status: 201 }),
    );

    await sender.send(MESSAGE);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ "api-key": "xkeysib-test" });
    const body = init?.body;
    if (typeof body !== "string") throw new Error("expected a JSON string body");
    expect(JSON.parse(body)).toEqual({
      sender: { name: "Meridian", email: "no-reply@meridian.app" },
      to: [{ email: "asha@example.com" }],
      subject: "Confirm your email for Meridian",
      htmlContent: "<p>042917</p>",
      textContent: "042917",
    });
  });

  it("fails with the status and Brevo's error code, never its message", async () => {
    const { sender } = senderWith(
      new Response(JSON.stringify({ code: "unauthorized", message: "Key for asha@example.com" }), {
        status: 401,
      }),
    );

    const error = await sender.send(MESSAGE).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(Error);
    expect(String(error)).toContain("HTTP 401, code unauthorized");
    expect(String(error)).not.toContain("asha@example.com");
  });

  it("refuses embedded images, which Brevo cannot send", async () => {
    const { sender, fetch } = senderWith(new Response(null, { status: 201 }));
    const withImage: EmailMessage = {
      ...MESSAGE,
      inlineImages: [
        { cid: "logo", filename: "l.png", contentType: "image/png", content: Buffer.from("") },
      ],
    };

    await expect(sender.send(withImage)).rejects.toThrow(/EMAIL_LOGO_URL/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects a sender that is not an address when it is created", () => {
    expect(() => new BrevoApiEmailSender({ apiKey: "k", from: "Meridian" })).toThrow();
  });
});
