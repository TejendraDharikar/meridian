import { parseAuthAttempts } from "@/lib/auth-attempts";
import { attemptsLeftMessage } from "@/features/auth/login-screen";

describe("parseAuthAttempts", () => {
  it("picks the sign-in policy closest to running out", () => {
    expect(parseAuthAttempts('"credentials"; r=40; t=540, "account"; r=3; t=300')).toEqual({
      remaining: 3,
      resetSeconds: 300,
    });
  });

  it.each([
    ["no header", null],
    ["another policy", '"general"; r=1; t=60'],
    ["unreadable numbers", '"account"; r=many; t=300'],
  ])("reads nothing from %s", (_case, header) => {
    expect(parseAuthAttempts(header)).toBeUndefined();
  });
});

describe("attemptsLeftMessage", () => {
  it("warns once three or fewer attempts are left, rounding the wait up", () => {
    expect(attemptsLeftMessage({ remaining: 1, resetSeconds: 61 })).toBe(
      "1 attempt left. The count resets in 2 minutes.",
    );
  });

  it.each([
    ["plenty are left", { remaining: 4, resetSeconds: 300 }],
    ["none are left (the 429 message says so)", { remaining: 0, resetSeconds: 300 }],
    ["nothing is known", undefined],
  ])("says nothing when %s", (_case, attempts) => {
    expect(attemptsLeftMessage(attempts)).toBeUndefined();
  });
});
