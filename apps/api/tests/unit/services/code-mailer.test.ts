import { Writable } from "node:stream";
import { pino } from "pino";
import { describe, expect, it } from "vitest";
import { CodeMailer } from "../../../src/services/code-mailer.js";
import { RecordingEmailSender } from "../../support/fakes/recording-email-sender.js";

describe("CodeMailer", () => {
  it("logs a failed send without throwing or logging the address", async () => {
    const lines: string[] = [];
    const logger = pino(
      new Writable({
        write(chunk: Buffer, _encoding, callback) {
          lines.push(chunk.toString());
          callback();
        },
      }),
    );
    const sender = new RecordingEmailSender();
    sender.shouldFail = true;

    expect(() => {
      new CodeMailer(sender, logger).sendInBackground(
        "passwordReset",
        "asha@example.com",
        "123456",
      );
    }).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));

    expect(lines.join("")).toContain("Failed to send code email");
    expect(lines.join("")).not.toContain("asha@example.com");
    expect(lines.join("")).not.toContain("123456");
  });

  it("links the logo from the configured URL, or embeds it when there is none", async () => {
    const sender = new RecordingEmailSender();
    const silent = pino({ level: "silent" });
    const logoUrl = "https://meridian.example/brand/meridian-mark.png";

    new CodeMailer(sender, silent, { logoUrl }).sendInBackground(
      "emailVerification",
      "a@b.test",
      "111111",
    );
    new CodeMailer(sender, silent).sendInBackground("emailVerification", "c@d.test", "222222");
    await new Promise((resolve) => setImmediate(resolve));

    const [linked, embedded] = sender.sent;
    expect(linked?.html).toContain(`src="${logoUrl}"`);
    expect(linked?.inlineImages).toBeUndefined();
    expect(embedded?.inlineImages).toHaveLength(1);
  });
});
