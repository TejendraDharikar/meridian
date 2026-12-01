import { beforeEach, describe, expect, it } from "vitest";
import { UnauthorizedError } from "../../../src/errors/app-errors.js";
import { type AuthFixture, createAuthFixture, GRACE_MS } from "../../support/auth-fixture.js";

const USER = "user-1";

let fixture: AuthFixture;

beforeEach(() => {
  fixture = createAuthFixture();
});

describe("SessionService.start", () => {
  it("issues an access token for the user and a 30-day refresh token", async () => {
    const session = await fixture.sessions.start(USER);

    await expect(fixture.tokens.verifyAccessToken(session.accessToken)).resolves.toBe(USER);
    expect(session.refreshTokenExpiresAt).toEqual(new Date("2026-12-28T10:00:00Z"));
  });
});

describe("SessionService.refresh", () => {
  it("rotates the token: the new one works and the old one is revoked", async () => {
    const session = await fixture.sessions.start(USER);

    const next = await fixture.sessions.refresh(session.refreshToken);

    expect(next.refreshToken).not.toBe(session.refreshToken);
    expect(fixture.refreshTokens.activeTokensFor(USER)).toHaveLength(1);
  });

  it("rejects an unknown or expired token", async () => {
    const session = await fixture.sessions.start(USER);
    fixture.clock.advanceMs(31 * 86_400_000);

    await expect(fixture.sessions.refresh("made-up")).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(fixture.sessions.refresh(session.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("tolerates reuse of a just-rotated token within the grace window", async () => {
    const session = await fixture.sessions.start(USER);
    const next = await fixture.sessions.refresh(session.refreshToken);
    fixture.clock.advanceMs(GRACE_MS - 1);

    await expect(fixture.sessions.refresh(session.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
    await expect(fixture.sessions.refresh(next.refreshToken)).resolves.toBeDefined();
  });

  it("revokes the family when a rotated token is reused after the grace window", async () => {
    const session = await fixture.sessions.start(USER);
    const next = await fixture.sessions.refresh(session.refreshToken);
    fixture.clock.advanceMs(GRACE_MS + 1);

    await fixture.sessions.refresh(session.refreshToken).catch(() => undefined);

    await expect(fixture.sessions.refresh(next.refreshToken)).rejects.toBeInstanceOf(
      UnauthorizedError,
    );
  });

  it("leaves other session families alone when one is revoked", async () => {
    const session = await fixture.sessions.start(USER);
    await fixture.sessions.start(USER); // another device
    await fixture.sessions.refresh(session.refreshToken);
    fixture.clock.advanceMs(GRACE_MS + 1);

    await fixture.sessions.refresh(session.refreshToken).catch(() => undefined);

    expect(fixture.refreshTokens.activeTokensFor(USER)).toHaveLength(1);
  });
});

describe("SessionService.end and endAll", () => {
  it("logout ends only its own family and is not treated as reuse later", async () => {
    const session = await fixture.sessions.start(USER);
    await fixture.sessions.start(USER);

    await fixture.sessions.end(session.refreshToken);
    fixture.clock.advanceMs(GRACE_MS + 1);
    await fixture.sessions.refresh(session.refreshToken).catch(() => undefined);

    expect(fixture.refreshTokens.activeTokensFor(USER)).toHaveLength(1);
  });

  it("logout succeeds without a token", async () => {
    await expect(fixture.sessions.end(undefined)).resolves.toBeUndefined();
  });

  it("endAll revokes every device", async () => {
    await fixture.sessions.start(USER);
    await fixture.sessions.start(USER);

    await fixture.sessions.endAll(USER, "PASSWORD_RESET");

    expect(fixture.refreshTokens.activeTokensFor(USER)).toHaveLength(0);
  });
});
