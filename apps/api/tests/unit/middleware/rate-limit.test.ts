import { describe, expect, it } from "vitest";
import { tooManyAttemptsMessage } from "../../../src/middleware/rate-limit.js";

describe("tooManyAttemptsMessage", () => {
  it("says how many minutes to wait, rounded up", () => {
    expect(tooManyAttemptsMessage(11 * 60 + 1)).toBe("Too many attempts. Try again in 12 minutes.");
  });

  it("never says less than one minute", () => {
    expect(tooManyAttemptsMessage(5)).toBe("Too many attempts. Try again in 1 minute.");
    expect(tooManyAttemptsMessage(60)).toBe("Too many attempts. Try again in 1 minute.");
  });
});
