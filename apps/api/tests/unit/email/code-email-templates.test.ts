import { describe, expect, it } from "vitest";
import { buildCodeEmail } from "../../../src/email/code-email-templates.js";

const CODE_PATTERN = /\b(\d{6})\b/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

function verificationEmail(code = "042917") {
  return buildCodeEmail("emailVerification", {
    to: "asha@example.com",
    code,
    validForMinutes: 10,
  });
}

describe("buildCodeEmail", () => {
  it("puts the code and its expiry in both the text and HTML versions", () => {
    const email = verificationEmail();

    expect(email.to).toBe("asha@example.com");
    expect(email.subject).toBe("Confirm your email for Meridian");
    for (const body of [email.text, email.html]) {
      expect(body).toContain("042917");
      expect(body).toContain("It expires in 10 minutes.");
      expect(body).toContain("Confirm your email");
    }
  });

  it("keeps the code as the first 6-digit number in the text, which tests and people scan for", () => {
    expect(CODE_PATTERN.exec(verificationEmail("000123").text)?.[1]).toBe("000123");
  });

  it("uses reset wording for password resets", () => {
    const email = buildCodeEmail("passwordReset", {
      to: "a@b.test",
      code: "123456",
      validForMinutes: 10,
    });

    expect(email.subject).toBe("Reset your Meridian password");
    expect(email.text).toContain("Your password hasn't changed.");
    expect(email.html).toContain("Reset your password");
  });

  it("attaches the logo as an inline PNG that the HTML references", () => {
    const email = verificationEmail();
    const logo = email.inlineImages?.[0];

    expect(logo).toMatchObject({ cid: "meridian-logo", contentType: "image/png" });
    expect(logo?.content.subarray(0, 4)).toEqual(PNG_SIGNATURE);
    expect(email.html).toContain('src="cid:meridian-logo"');
  });

  it("escapes text placed into the HTML", () => {
    const email = verificationEmail('<b>"1"</b>');

    expect(email.html).toContain("&lt;b&gt;&quot;1&quot;&lt;/b&gt;");
    expect(email.html).not.toContain('<b>"1"</b>');
  });

  it("never puts the recipient's address in the body", () => {
    const email = verificationEmail();

    expect(email.text).not.toContain("asha@example.com");
    expect(email.html).not.toContain("asha@example.com");
  });

  it("links the logo from a URL instead of embedding it when one is given", () => {
    const email = buildCodeEmail("emailVerification", {
      to: "asha@example.com",
      code: "042917",
      validForMinutes: 10,
      logoUrl: "https://meridian.example/brand/meridian-mark.png?v=1&x=2",
    });

    expect(email.inlineImages).toBeUndefined();
    expect(email.html).toContain(
      'src="https://meridian.example/brand/meridian-mark.png?v=1&amp;x=2"',
    );
    expect(email.html).not.toContain("cid:");
  });
});
