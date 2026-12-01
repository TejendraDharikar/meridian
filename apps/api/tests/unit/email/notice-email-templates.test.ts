import { describe, expect, it } from "vitest";
import { buildNoticeEmail } from "../../../src/email/notice-email-templates.js";

describe("buildNoticeEmail", () => {
  it("says the password changed and what to do if it was not you", () => {
    const email = buildNoticeEmail({ kind: "passwordChanged" }, { to: "asha@example.com" });

    expect(email.subject).toBe("Your Meridian password was changed");
    for (const body of [email.text, email.html]) {
      expect(body).toContain("Other devices were logged out.");
      expect(body).toContain("Forgot password");
    }
  });

  it("names the new address and escapes it in the HTML", () => {
    const email = buildNoticeEmail(
      { kind: "emailChanged", newEmail: "a<b>@example.com" },
      { to: "old@example.com" },
    );

    expect(email.to).toBe("old@example.com");
    expect(email.text).toContain("a<b>@example.com");
    expect(email.html).toContain("a&lt;b&gt;@example.com");
    expect(email.html).not.toContain("a<b>@example.com");
  });

  it("embeds the logo unless a logo URL is given", () => {
    expect(
      buildNoticeEmail({ kind: "passwordChanged" }, { to: "a@b.co" }).inlineImages,
    ).toHaveLength(1);
    const linked = buildNoticeEmail(
      { kind: "passwordChanged" },
      { to: "a@b.co", logoUrl: "https://example.com/logo.png" },
    );
    expect(linked.inlineImages).toBeUndefined();
    expect(linked.html).toContain("https://example.com/logo.png");
  });
});
