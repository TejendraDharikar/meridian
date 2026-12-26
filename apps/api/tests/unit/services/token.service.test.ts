import { describe, expect, it } from "vitest";
import { UnauthorizedError } from "../../../src/errors/app-errors.js";
import type { Clock } from "../../../src/lib/clock.js";
import { TokenService } from "../../../src/services/token.service.js";

const SECRET = "test-secret-that-is-at-least-32-characters";
const TTL_SECONDS = 900;

function createClock(start: string) {
  let now = new Date(start);
  const clock: Clock = { now: () => now };
  return {
    clock,
    advanceSeconds: (seconds: number) => (now = new Date(now.getTime() + seconds * 1000)),
  };
}

function createService(clock: Clock, secret = SECRET) {
  return new TokenService({ accessTokenSecret: secret, accessTokenTtlSeconds: TTL_SECONDS }, clock);
}

describe("TokenService access tokens", () => {
  it("round-trips the user ID", async () => {
    const { clock } = createClock("2026-11-28T10:00:00Z");
    const service = createService(clock);

    const { token } = await service.issueAccessToken("user-1");

    await expect(service.verifyAccessToken(token)).resolves.toBe("user-1");
  });

  it("reports when the token expires, rounded down to the second like the token itself", async () => {
    const { clock } = createClock("2026-11-28T10:00:00.750Z");

    const { expiresAt } = await createService(clock).issueAccessToken("user-1");

    expect(expiresAt.toISOString()).toBe("2026-11-28T10:15:00.000Z");
  });

  it("rejects a token after it expires", async () => {
    const { clock, advanceSeconds } = createClock("2026-11-28T10:00:00Z");
    const service = createService(clock);
    const { token } = await service.issueAccessToken("user-1");

    advanceSeconds(TTL_SECONDS + 1);

    await expect(service.verifyAccessToken(token)).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects a token signed with another secret", async () => {
    const { clock } = createClock("2026-11-28T10:00:00Z");
    const { token: forged } = await createService(
      clock,
      "another-secret-that-is-32-characters!!",
    ).issueAccessToken("user-1");

    await expect(createService(clock).verifyAccessToken(forged)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("rejects garbage", async () => {
    const { clock } = createClock("2026-11-28T10:00:00Z");

    await expect(createService(clock).verifyAccessToken("not.a.jwt")).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });
});

describe("TokenService refresh tokens", () => {
  it("generates unique tokens whose hash matches", () => {
    const { clock } = createClock("2026-11-28T10:00:00Z");
    const service = createService(clock);

    const first = service.generateRefreshToken();
    const second = service.generateRefreshToken();

    expect(first.token).not.toBe(second.token);
    expect(first.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(service.hashRefreshToken(first.token)).toBe(first.tokenHash);
  });
});
