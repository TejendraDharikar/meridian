import { describe, expect, it } from "vitest";
import { parseMailbox } from "../../../src/email/mailbox.js";

describe("parseMailbox", () => {
  it("reads a name and address, with or without quotes, or a bare address", () => {
    expect(parseMailbox("Meridian <no-reply@meridian.app>")).toEqual({
      name: "Meridian",
      email: "no-reply@meridian.app",
    });
    expect(parseMailbox('"Meridian Team" <hi@meridian.app>')).toEqual({
      name: "Meridian Team",
      email: "hi@meridian.app",
    });
    expect(parseMailbox("<hi@meridian.app>")).toEqual({
      name: undefined,
      email: "hi@meridian.app",
    });
    expect(parseMailbox(" hi@meridian.app ")).toEqual({ email: "hi@meridian.app" });
  });

  it("throws on something that is not an address", () => {
    expect(() => parseMailbox("Meridian")).toThrow(/Not an email address/);
    expect(() => parseMailbox("Meridian <not-an-address>")).toThrow(/Not an email address/);
  });
});
